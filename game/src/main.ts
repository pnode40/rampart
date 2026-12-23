// The page: which screen is showing, the loop, and the wiring between input, rules, view and sound.
import * as THREE from 'three';
import config from '../data/config.json';
import { isWalledIn, outside, repairStartingWalls } from './game/board';
import { STEP, newMatch, nextRound, update, type Match } from './game/match';
import { clock, install, manual } from './hook';
import { Hud, NAMES, type Message, type SideInfo } from './hud';
import { Input, type Pad } from './input';
import { loadModels } from './models';
import { Sound } from './sound';
import { View } from './view';

const TOP_BAR = 76; // the same height as #bar in index.html
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const input = new Input(config);
const sound = new Sound(config.volume);
const hud = new Hud();
const view = new View(document.querySelector<HTMLCanvasElement>('#game')!, await loadModels(), config, calm);

let scene: 'join' | 'play' | 'pause' = 'join';
let match: Match = newMatch(config);
let acc = 0; // time not yet used by a rule step
let hold = 0; // seconds before a press can close the end message, so mashing does not skip it

// ---- Input from the page ----------------------------------------------------------------
addEventListener('keydown', e => {
  sound.wake();
  if (!e.repeat) input.keyDown(e.code);
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => input.keyUp(e.code));
addEventListener('pointerup', () => sound.wake());
addEventListener('gamepadconnected', () => sound.wake());
addEventListener('blur', () => {
  input.letGo();
  if (scene === 'play' && match.phase !== 'check') scene = 'pause'; // nobody can play, so the timer must not run
});

let padsBlocked = false;
function pads(): readonly (Pad | null)[] {
  try { return navigator.getGamepads(); } catch { padsBlocked = true; return []; }
}

// ---- One step of the game ---------------------------------------------------------------
function step(): void {
  input.poll(pads());
  if (input.pressed('KeyM')) sound.setMuted(!sound.muted);
  if (scene === 'join') {
    if (input.join().length) { sound.wake(); sound.join(); }
    if (input.slots.every(Boolean) && !input.lost().length) { match = newMatch(config); view.reset(); scene = 'play'; }
    return;
  }
  if (input.lost().length) {
    scene = 'pause';
    if (input.join().length) sound.join();
    return;
  }
  if (input.pausePressed()) { scene = scene === 'play' ? 'pause' : 'play'; return; }
  if (scene === 'pause') return;

  const intents = input.intents(STEP);
  if (match.phase === 'check') {
    hold -= STEP;
    if (hold > 0 || !intents.some(i => i.fire)) return;
    repairStartingWalls(match.board); // stands in for rebuilding, until step 3
    nextRound(match, config);
    view.tidy();
    return;
  }
  const before = Math.ceil(match.timeLeft);
  update(match, intents, config, STEP);
  if (before !== Math.ceil(match.timeLeft) && match.timeLeft > 0 && match.timeLeft <= 5) sound.tick();
  for (const e of match.events) sound[e.kind]();
  view.react(match);
  hold = config.messageHoldSeconds;
}

// ---- What the screen says ---------------------------------------------------------------
function sideInfo(): [SideInfo, SideInfo] {
  const out = outside(match.board, config.cornersCountAsClosed);
  const one = (side: 0 | 1): SideInfo => ({
    castles: match.board.castles.filter(c => c.side === side && isWalledIn(out, c.x, c.y)).length,
    placed: match.board.cannons.filter(c => c.side === side).length,
    last: match.phase === 'cannons' ? match.players[side].left
      : match.board.cannons.filter(c => c.side === side && c.active && c.reload === 0).length,
    lastName: match.phase === 'cannons' ? 'To place' : 'Ready',
  });
  return [one(0), one(1)];
}

/** The last button each controller sent, by the controller's number. */
const lastButton = new Map<number, number>();
const BUTTONS = ['A', 'B', 'X', 'Y'];

/** What the game receives from one controller, so a silent one is easy to spot on the join screen. */
function padLine(p: Pad): string {
  const name = `Controller ${p.index + 1}`;
  const side = input.slots.findIndex(s => s?.kind === 'pad' && s.index === p.index);
  if (side >= 0) return `${name}: playing ${NAMES[side]}`;
  const down = p.buttons.findIndex(b => b.pressed);
  if (down >= 0) lastButton.set(p.index, down);
  const last = lastButton.get(p.index);
  if (last !== undefined) return `${name}: sent ${BUTTONS[last] ?? `button ${last}`}, needs A`;
  const moved = p.axes.some(a => Math.abs(a) > 0.5);
  return `${name}: ${moved ? 'stick moves, needs A' : 'nothing pressed yet'}`;
}

let frameTime = 1 / 60; // a running average, in seconds
function slowNote(): string {
  return frameTime > 1 / 25 ? `The picture is slow (${Math.round(1 / frameTime)} a second), so hold the button a little longer.` : '';
}

function message(): Message | null {
  const lost = input.lost();
  const odd = input.seen().find(p => p.mapping !== 'standard');
  const oddNote = odd && `"${odd.id}" has an unusual button layout, so its buttons may not match.`;
  if (scene === 'join') {
    const seat = (side: 0 | 1): string => {
      const slot = input.slots[side];
      if (!slot || lost.includes(side)) return `Press the bottom button, or ${side ? 'Enter' : 'Space'}`;
      return slot.kind === 'keys' ? 'Ready on the keyboard' : 'Ready on a controller';
    };
    return {
      title: 'Rampart Versus', sides: [seat(0), seat(1)],
      lines: ['The first controller to press plays Blue, on the left.', 'Bottom button: A on Xbox, X on PlayStation. Start or Esc pauses. M turns sound off.'],
      pads: input.seen().map(padLine),
      note: padsBlocked ? 'This page is not allowed to use controllers. Open the file from your PC instead.'
        : oddNote || (sound.waiting && input.slots.some(Boolean) ? 'Click the page once to turn the sound on.' : '')
        || (input.seen().length ? slowNote() : 'No controller found yet. Press any button on it to wake it. In a preview, controllers may not work: open the saved file instead.'),
    };
  }
  if (lost.length) {
    return {
      title: `${lost.map(s => NAMES[s]).join(' and ')} lost a controller`,
      lines: [`Plug it back in and press its bottom button. To use the keyboard, press ${lost.map(s => (s ? 'Enter' : 'Space')).join(' or ')}.`],
    };
  }
  if (scene === 'pause') return { title: 'Paused', lines: ['Press Start or Esc to carry on.'] };
  if (match.phase === 'check') {
    const walls = (n: number): string => `Broke ${n} ${n === 1 ? 'wall' : 'walls'}`;
    return {
      title: `Round ${match.round} is over`, sides: [walls(match.players[0].broken), walls(match.players[1].broken)],
      lines: [`Press A, Space or Enter for round ${match.round + 1}.`],
      note: 'You cannot rebuild or win yet. For now, the game repairs all walls between rounds.',
    };
  }
  return null;
}

const PHASES = { cannons: 'Place cannons', ready: 'Get ready', battle: 'Battle', check: 'Round over' } as const;

function draw(dt: number): void {
  hud.sides(sideInfo());
  const { phase } = match, playing = scene === 'play';
  hud.timer(match.timeLeft, PHASES[phase], playing && (phase === 'cannons' || phase === 'battle') && match.timeLeft <= 5);
  hud.banner(!playing ? '' : phase === 'cannons' ? 'Place your cannons inside your walls. Then the battle starts.'
    : phase === 'ready' ? 'Get ready to fire' : phase === 'battle' && match.timeLeft > config.battleSeconds - 4 ? 'Fire! Aim at the walls on the other side.' : '', phase === 'ready');
  hud.message(message());
  view.draw(match, scene !== 'join', scene === 'pause' ? 0 : dt, scene === 'play' ? acc : 0);
}

// ---- Loop: equal steps, however fast the screen is ----------------------------------------
const timer = new THREE.Timer();
timer.connect(document); // a hidden tab's time is skipped, not run all at once
let last = clock.now();
function tick(): void {
  last = clock.now();
  timer.update(last * 1000);
  frameTime += (timer.getDelta() - frameTime) * 0.05;
  const dt = Math.min(timer.getDelta(), 0.25); // a stall never fast-forwards the game
  for (acc += dt; acc >= STEP; acc -= STEP) step();
  draw(dt);
}
// A headless browser may run timers but almost no frames, so a timer steps in when none has come for 100 ms.
function fallback(): void { if (document.visibilityState === 'visible' && clock.now() - last > 0.1) tick(); }

install({
  get scene() { return scene; },
  get state() { return match; },
  press(code) { input.keyDown(code); input.keyUp(code); },
  hold(code, on) { if (on) input.keyDown(code); else input.keyUp(code); },
  step(n = 1, show = true) { for (let i = 0; i < n; i++) step(); if (show) draw(1); },
});

const fit = (): void => { view.fit(innerWidth, innerHeight - TOP_BAR); draw(1); };
addEventListener('resize', fit);
fit();
if (!manual) { timer.update(clock.now() * 1000); setInterval(fallback, 50); requestAnimationFrame(function loop() { tick(); requestAnimationFrame(loop); }); }
