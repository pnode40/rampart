// Which cannonballs whistle, and the pitch of the first whistle. whistle-voice.ts makes the sound. No browser code, so it can be tested.
import { ballHeight, HIGHEST } from './arc';
import type { Side } from './game/board';
import type { Ball } from './game/match';

const FIRST = 3; // shots of a volley that whistle
export const MOST = 4; // whistles at once, both sides together
const LOW = 480, HIGH = 1500; // Hz, on the ground and at the top of the highest arc
export const TEAM_PITCH = [1, 0.84] as const; // Red's is about three notes lower

/** `part` goes from 0, leaving the cannon, to 1, landing. It is highest at the top of the arc. */
export function whistlePitch(side: Side, part: number, distance: number): number {
  return TEAM_PITCH[side] * (LOW + (HIGH - LOW) * ballHeight(part, distance) / (HIGHEST + 1)); // + 1: the ball starts on top of a wall
}

/** 0 to 1. It swells after the bang and stops short of the landing. */
export const whistleLoudness = (part: number): number => Math.min(1, Math.max(0, part - 0.04) / 0.16, Math.max(0, 1 - part) / 0.06);

/** `part` is how far along its flight a ball is, from 0 to 1. Distance is in squares. */
export interface Whistle { ball: Ball; side: Side; part: number; distance: number }

/** Picks the balls that whistle: a volley is everything a side fires in the time its cannons take to reload. */
export class Whistles {
  private time = 0;
  private volleys: [{ start: number; shots: number }, { start: number; shots: number }] = [{ start: -Infinity, shots: 0 }, { start: -Infinity, shots: 0 }];
  /** Every ball seen, and whether it whistles. */
  private known = new WeakMap<Ball, boolean>();
  constructor(private reloadSeconds: number) {}

  /** Once after every step of the game. */
  step(balls: readonly Ball[], dt: number): void {
    this.time += dt;
    for (const ball of balls) {
      if (this.known.has(ball)) continue;
      const volley = this.volleys[ball.side];
      if (this.time - volley.start > this.reloadSeconds - 1e-6) Object.assign(volley, { start: this.time, shots: 0 });
      volley.shots++;
      this.known.set(ball, volley.shots <= FIRST && balls.filter(b => this.known.get(b)).length < MOST);
    }
  }

  /** What to play now. `ahead` is the time since the last step. */
  now(balls: readonly Ball[], ahead: number): Whistle[] {
    return balls.filter(b => this.known.get(b)).map(ball => ({
      ball, side: ball.side, part: Math.min(1, (ball.time + ahead) / ball.flight), distance: Math.hypot(ball.x + 0.5 - ball.fromX, ball.y + 0.5 - ball.fromY),
    }));
  }
}
