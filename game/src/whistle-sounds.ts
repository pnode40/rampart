// The page for choosing the whistle of a flying cannonball. It uses the game's own sound code, so it sounds the
// same as in a match: the same flight times, loudness and limit on whistles at once.
import config from '../data/config.json';
import type { Ball } from './game/match';
import { Sound } from './sound';
import { Whistles } from './whistle';
import type { WhistleName } from './whistle-voice';

const sound = new Sound(config.volume);
let turn = 0; // the latest press of a button. Older ones stop

/** One ball with only its whistle, or six from both sides with the cannons and the walls they hit. */
function play(name: WhistleName, shots: number): void {
  const mine = ++turn, whistles = new Whistles(config.reloadSeconds), start = performance.now() / 1000;
  sound.wake();
  sound.whistle([]);
  sound.whistleName = name;
  const waiting = Array.from({ length: shots }, (_, i) => {
    const distance = shots > 1 ? [40, 44, 34, 50, 38, 46][i] : 40;
    const ball: Ball = { side: (i % 2) as 0 | 1, fromX: 10, fromY: 20, x: 10 + distance - 0.5, y: 19.5, time: 0, flight: config.ballSeconds + distance * config.ballSecondsPerSquare };
    return { ball, at: 0.05 + i * 0.35 };
  });
  let flying: Ball[] = [], last = start;
  const step = (): void => {
    if (mine !== turn) return;
    const now = performance.now() / 1000, dt = now - last;
    last = now;
    for (const b of flying) b.time += dt;
    for (const b of flying) if (b.time >= b.flight && shots > 1) sound.wallHit();
    flying = flying.filter(b => b.time < b.flight);
    while (waiting.length && now - start >= waiting[0].at) {
      flying.push(waiting.shift()!.ball);
      if (shots > 1) sound.fired();
    }
    whistles.step(flying, dt);
    sound.whistle(whistles.now(flying, 0));
    if (waiting.length || flying.length) requestAnimationFrame(step);
  };
  step();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { turn++; sound.whistle([]); } }); // a hidden page would hold its note

const buttons = [...document.querySelectorAll('button')];
for (const b of buttons) {
  b.disabled = true;
  b.addEventListener('click', () => play((b.dataset.play ?? b.dataset.volley) as WhistleName, b.dataset.volley ? 6 : 1));
}
await sound.made;
for (const b of buttons) b.disabled = false;
document.getElementById('status')!.textContent = 'Play is one ball on its own. Six shots adds the cannons and wall hits, as in a battle. Listen on the PC you play on, then tell Claude A, B, C or keep.';
