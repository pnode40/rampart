import { describe, expect, it } from 'vitest';
import type { Ball } from '../../src/game/match';
import { MOST, Whistles, whistlePitch } from '../../src/whistle';

const ball = (side: 0 | 1): Ball => ({ side, x: 50, y: 20, fromX: 10, fromY: 20, time: 0, flight: 3.7 });
const whistling = (w: Whistles, balls: Ball[]) => w.now(balls, 0).map(n => n.ball);

describe('the whistle', () => {
  it.each([8, 30, 60])('rises to the top of the arc and then falls, over %i squares', distance => {
    for (const side of [0, 1] as const) {
      const pitches = Array.from({ length: 101 }, (_, i) => whistlePitch(side, i / 100, distance)), top = pitches.indexOf(Math.max(...pitches));
      expect(Math.abs(top - 50)).toBeLessThanOrEqual(2);
      pitches.forEach((p, i) => { if (i) expect(p > pitches[i - 1]).toBe(i <= top); });
      expect(pitches[top] / pitches[0]).toBeGreaterThan(1.3); // enough to hear
    }
  });
  it('is slightly lower for Red', () => {
    const ratio = whistlePitch(1, 0.5, 40) / whistlePitch(0, 0.5, 40);
    expect(ratio).toBeGreaterThan(0.75); expect(ratio).toBeLessThan(0.95);
  });
  it('comes from the first three shots of a volley, and again from the next volley', () => {
    const w = new Whistles(2.5), balls: Ball[] = [];
    for (let i = 0; i < 6; i++) { balls.push(ball(0)); w.step(balls, 0.2); }
    expect(whistling(w, balls)).toEqual(balls.slice(0, 3));
    const next: Ball[] = [ball(0)];
    w.step(next, 2);
    expect(whistling(w, next)).toEqual(next);
  });
  it('never comes from more than four balls at once', () => {
    const w = new Whistles(0.3), balls: Ball[] = [];
    for (let i = 0; i < 40; i++) { balls.push(ball((i % 2) as 0 | 1)); w.step(balls, 0.1); expect(whistling(w, balls).length).toBeLessThanOrEqual(MOST); }
    expect(MOST).toBe(4);
    expect(whistling(w, balls)).toHaveLength(4);
  });
  it('does not start late when room comes free', () => {
    const w = new Whistles(9), balls = [0, 0, 0, 0].map(() => ball(0));
    w.step(balls, 0.1);
    const late = balls.slice(3);
    w.step(late, 0.1);
    expect(whistling(w, late)).toEqual([]);
  });
});
