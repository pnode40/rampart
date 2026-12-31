// For the pages for choosing a sound: balls that fly, whistle and land as in a match, with nothing to see.
import config from '../data/config.json';
import type { Ball } from './game/match';
import type { Sound } from './sound';
import { Whistles } from './whistle';

const DISTANCES = [40, 44, 34, 50, 38, 46]; // squares
export interface Volley { shots: number; /** Seconds between two shots. */ apart: number; /** Play the cannons and the walls they hit too. */ bangs: boolean; /** Start this many seconds before the landing, instead of at the cannon. */ landIn?: number }

/** Plays one volley at a time. The function it gives starts one, and an empty one stops everything. */
export function volleys(sound: Sound): (volley: Volley | null) => void {
  let turn = 0;
  const play = (volley: Volley | null): void => {
    const mine = ++turn;
    sound.whistle([]);
    if (!volley) return;
    const { shots, apart, bangs, landIn } = volley, whistles = new Whistles(config.reloadSeconds), start = performance.now() / 1000;
    const waiting = Array.from({ length: shots }, (_, i) => {
      const distance = DISTANCES[i % DISTANCES.length], flight = config.ballSeconds + distance * config.ballSecondsPerSquare;
      const ball: Ball = { side: (i % 2) as 0 | 1, fromX: 10, fromY: 20, x: 10 + distance - 0.5, y: 19.5, time: landIn === undefined ? 0 : flight - landIn, flight };
      return { ball, at: 0.05 + i * apart };
    });
    let flying: Ball[] = [], last = start;
    const step = (): void => {
      if (mine !== turn) return;
      const now = performance.now() / 1000, dt = now - last;
      last = now;
      for (const b of flying) b.time += dt;
      if (bangs) for (const b of flying) if (b.time >= b.flight) sound.wallHit();
      flying = flying.filter(b => b.time < b.flight);
      while (waiting.length && now - start >= waiting[0].at) {
        flying.push(waiting.shift()!.ball);
        if (bangs) sound.fired();
      }
      whistles.step(flying, dt);
      sound.whistle(whistles.now(flying, 0));
      if (waiting.length || flying.length) requestAnimationFrame(step);
    };
    step();
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) play(null); }); // a hidden page would hold its note
  return play;
}
