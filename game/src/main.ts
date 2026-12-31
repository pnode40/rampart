// The page: which screen is showing, the loop, and the wiring between input, rules, view and sound.
import * as THREE from 'three';
import config from '../data/config.json';
import { at, isWalledIn, outside, useBoard } from './game/board';
import { computerIntent, newComputer, type Computer } from './game/computer';
import { STEP, hasRoom, newMatch, update, type Intent, type Match } from './game/match';
import { pieceCells } from './game/pieces';
import { SHAPES, shapeOf, type ShapeName } from './game/shapes';
import { clock, install, manual, params } from './hook';
import { Hud, NAMES, type Message, type SideInfo } from './hud';
import { Input, type Pad } from './input';
import { loadModels } from './models';
import { Sound } from './sound';
import { Whistles } from './whistle';
import type { Top } from './teams';
import { View } from './view';

declare const __CHANGED__: string; // filled in by the build
/** So a player can tell an old copy from a new one. Shown in the PC's own time. */
const VERSION = `Version from ${new Date(__CHANGED__).toLocaleString('en-US', { month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}`;
const TOP_BAR = 76; // the same height as #bar in index.html
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const input = new Input(config);
const sound = new Sound(config.volume), whistles = new Whistles(config.reloadSeconds);
const hud = new Hud();
const rules = config;
useBoard(params.get('board') === 'small' ? 'small' : 'big');
const view = new View(document.querySelector<HTMLCanvasElement>('#game')!, await loadModels(), rules, calm);

let scene: 'join' | 'choose' | 'play' | 'pause' = 'join';
/** The starting walls each side picked. They stay picked for the next match. */
const picks: [ShapeName, ShapeName] = ['square', 'square'];
/** How the towers end. Looks only. */
const tops: [Top, Top] = ['pointed', 'plain'];
/** Set when one side is played by the computer. */
let computer: Computer | null = null;
let ready: [boolean, boolean] = [false, false];
const wait = [0, 0]; // seconds before a held stick changes the shape again
/** Different wall pieces every match, unless a test asks for a seed. */
const freshSeed = (): number => Number(params.get('seed')) || Math.floor(Math.random() * 1e6) + 1;
let match: Match = newMatch(rules, freshSeed(), picks);
/** A new match on the picked walls. The board behind the choosing screen is the one that will be played. */
function setUp(seed: number): void { match = newMatch(rules, seed, [...picks]); view.start(match.shapes, [...tops]); }
function startChoosing(): void {
  const seed = freshSeed(), side = input.slots.findIndex(s => s?.kind === 'computer');
  ready = [false, false];
  computer = null;
  if (side === 0 || side === 1) {
    computer = newComputer(side, seed);
    picks[side] = SHAPES[seed % SHAPES.length].name;
    ready[side] = true;
  }
  setUp(seed);
  scene = 'choose';
}
/** Left and right change a side's walls, up and down its towers, and a press says it is ready. */
function choose(): void {
  input.intents(STEP).forEach(({ dx, dy, fire }, side) => {
    wait[side] -= STEP;
    if (dx || dy) {
      if (wait[side] > 0) return;
      wait[side] = 0.15;
      const now = SHAPES.findIndex(s => s.name === picks[side]);
      if (dy) tops[side] = tops[side] === 'plain' ? 'pointed' : 'plain';
      else picks[side] = SHAPES[(now + dx + SHAPES.length) % SHAPES.length].name;
      ready[side] = false;
      setUp(match.seed);
      sound.turned();
    } else if (fire && !ready[side]) { ready[side] = true; sound.placed(); }
  });
  if (ready[0] && ready[1]) scene = 'play';
}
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
  if (scene === 'play' && match.phase !== 'over') scene = 'pause'; // nobody can play, so the timer must not run
  sound.whistle([]); // a hidden page draws nothing more, so nothing else would end them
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
    if (input.join().length || input.playAlone()) { sound.wake(); sound.join(); }
    if (input.slots.every(Boolean) && !input.lost().length) startChoosing();
    return;
  }
  if (input.lost().length) {
    if (scene === 'play') scene = 'pause';
    if (input.join().length) sound.join();
    return;
  }
  if (scene === 'choose') { choose(); return; }
  if (input.pausePressed()) { scene = scene === 'play' ? 'pause' : 'play'; return; }
  if (scene === 'pause') return;

  const intents: [Intent, Intent] = input.intents(STEP);
  if (computer) intents[computer.side] = computerIntent(computer, match, rules, STEP);
  if (match.phase === 'over') {
    hold -= STEP;
    if (hold <= 0 && intents.some(i => i.fire)) startChoosing();
    return;
  }
  const before = Math.ceil(match.timeLeft);
  update(match, intents, rules, STEP);
  if (timed() && before !== Math.ceil(match.timeLeft) && match.timeLeft > 0 && match.timeLeft <= 5) sound.tick();
  for (const e of match.events) {
    if (e.kind !== 'groundHit') { sound[e.kind](); continue; }
    const spot = at(e.x, e.y), { hits, burning } = match.board;
    sound.groundHit(burning[spot] ? 0 : hits[spot], rules.hitsToFire);
  }
  whistles.step(match.balls, STEP);
  view.react(match);
  hold = config.messageHoldSeconds;
}

/** True in the phases players race against. */
const timed = (): boolean => match.phase === 'cannons' || match.phase === 'battle' || match.phase === 'rebuild';
const rebuilding = (): boolean => match.phase === 'regroup' || match.phase === 'rebuild';

// ---- What the screen says ---------------------------------------------------------------
function sideInfo(): [SideInfo, SideInfo] {
  const out = outside(match.board, rules.cornersCountAsClosed);
  const one = (side: 0 | 1): SideInfo => {
    const castles = match.board.castles.filter(c => c.side === side && isWalledIn(out, c.x, c.y)).length;
    const next = match.pieces[match.players[side].piece + 1];
    const { cannons } = match.board, placing = match.phase === 'cannons';
    return {
      castles,
      next: rebuilding() && next !== undefined ? middle(pieceCells(next, 0)) : null,
      danger: castles === 0 && rebuilding(),
      noRoom: castles > 0 && rebuilding() && !hasRoom(match, side, rules),
      placed: cannons.filter(c => c.side === side).length,
      last: placing ? match.players[side].left : cannons.filter(c => c.side === side && c.active && c.reload === 0).length,
      lastName: placing ? 'To place' : rebuilding() ? 'Next' : 'Ready',
    };
  };
  return [one(0), one(1)];
}

/** Moves a shape to the middle of a 4 x 4 picture whose top left is -1, -1. */
function middle(cells: (readonly [number, number])[]): [number, number][] {
  const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]);
  const dx = 1 - (Math.min(...xs) + Math.max(...xs) + 1) / 2, dy = 1 - (Math.min(...ys) + Math.max(...ys) + 1) / 2;
  return cells.map(([x, y]) => [x + dx, y + dy]);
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
      lines: ['Playing alone? Press the top button, or C, to play against the computer.', 'The first controller to press plays Blue, on the left.', 'Bottom button: A on Xbox, X on PlayStation. Top button: Y or triangle. Start or Esc pauses. M turns sound off.'],
      pads: input.seen().map(padLine), version: VERSION,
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
  if (scene === 'choose') {
    const seat = (side: 0 | 1): string => `${shapeOf(picks[side]).title}. ${shapeOf(picks[side]).note}.\n${tops[side] === 'plain' ? 'Plain' : 'Pointed'} towers.\n${computer?.side === side ? 'Played by the computer' : ready[side] ? 'Locked in' : 'Still choosing'}`;
    return {
      title: 'Choose your walls', sides: [seat(0), seat(1)], shapes: [shapeOf(picks[0]).rows, shapeOf(picks[1]).rows.map(r => [...r].reverse().join('')).reverse()],
      lines: ['Left and right change the walls. Up and down change the towers. The bottom button, Space or Enter locks it in.'],
      note: `Every shape has the same amount of wall and land. Towers are only for looks.${computer ? ' For two players, press F5 to start over.' : ''}`,
    };
  }
  if (scene === 'pause') return { title: 'Paused', version: VERSION, lines: ['Press Start or Esc to carry on.'],
    note: 'Keyboard, Blue: W A S D to move, Space to fire or place, Q and E to turn. Red: arrow keys, Enter, comma and period.' };
  if (match.phase === 'over') {
    const { winner, by, safe, land } = match.result!;
    const castles = (n: number): string => (n === 0 ? 'No castle walled in' : `${n} ${n === 1 ? 'castle' : 'castles'} walled in`);
    const won = winner === null || winner === 'draw' ? '' : NAMES[winner], beaten = winner === 0 ? 'Red' : 'Blue';
    const why = {
      lost: won ? `${beaten} had no castle walled in when the rebuild ended.` : 'Neither side had a castle walled in when the rebuild ended.',
      castles: `${won} had more castles walled in after ${match.round} rounds.`,
      land: `Castles were equal after ${match.round} rounds, but ${won} had more walled-in land: ${Math.max(...land)} squares to ${Math.min(...land)}.`,
      tie: `Castles and walled-in land were equal after ${match.round} rounds.`,
    };
    return {
      title: won ? `${won} wins!` : 'It is a draw', sides: [castles(safe[0]), castles(safe[1])],
      lines: [why[by!], 'Press A, Space or Enter to play again.'],
    };
  }
  return null;
}

const PHASES = {
  cannons: 'Place cannons', ready: 'Get ready', battle: 'Battle', regroup: 'Get ready', rebuild: 'Rebuild', check: 'Checking', over: 'Match over',
} as const;

/** What to do now, in one line. The big ones announce a change. */
function banner(): { words: string; loud: boolean } {
  const quiet = (words: string) => ({ words, loud: false }), loud = (words: string) => ({ words, loud: true });
  switch (match.phase) {
    case 'cannons': return quiet('Place your cannons inside your walls');
    case 'ready': return loud('Get ready to fire');
    case 'battle': return quiet(match.timeLeft > config.battleSeconds - 4 ? 'Fire! Aim at the walls on the other side' : '');
    case 'regroup': return loud('Rebuild your walls');
    case 'rebuild': return quiet(match.timeLeft > config.rebuildSeconds - 6 ? 'Wall in a castle before the time runs out. The shoulder buttons turn the piece' : '');
    case 'check': {
      const { safe } = match.result!, lost = ([0, 1] as const).filter(s => safe[s] === 0);
      if (lost.length) return loud(lost.length === 2 ? 'Both sides lost their castles' : `${NAMES[lost[0]]} has no castle left`);
      return loud(match.result!.winner === null ? `Both sides hold. Round ${match.round + 1} is next` : 'That was the last round');
    }
    case 'over': return quiet('');
  }
}

function draw(dt: number): void {
  hud.sides(sideInfo());
  const playing = scene === 'play', { words, loud } = banner();
  hud.timer(match.timeLeft, PHASES[match.phase], `Round ${match.round} of ${config.rounds}`, playing && timed() && match.timeLeft <= 5);
  hud.banner(playing ? words : '', loud);
  hud.message(message());
  view.draw(match, scene === 'play' || scene === 'pause', scene === 'pause' ? 0 : dt, scene === 'play' ? acc : 0);
  sound.whistle(playing ? whistles.now(match.balls, acc) : []);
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
  marks: () => view.marks(),
  press(code) { input.keyDown(code); input.keyUp(code); },
  hold(code, on) { if (on) input.keyDown(code); else input.keyUp(code); },
  step(n = 1, show = true) { for (let i = 0; i < n; i++) step(); if (show) draw(1); },
});

const fit = (): void => { view.fit(innerWidth, innerHeight - TOP_BAR); draw(1); };
addEventListener('resize', fit);
fit();
if (!manual) { timer.update(clock.now() * 1000); setInterval(fallback, 50); requestAnimationFrame(function loop() { tick(); requestAnimationFrame(loop); }); }
