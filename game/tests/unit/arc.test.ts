import { describe, expect, it } from 'vitest';
import { ballHeight, ballShadow, ballSize } from '../../src/arc';

it('a ball climbs high in the middle and ends at wall height or lower', () => {
  expect(ballHeight(0, 20)).toBe(1);
  expect(ballHeight(1, 20)).toBe(0.5);
  expect(ballHeight(0.5, 20)).toBeGreaterThan(13);
  expect(ballHeight(0.5, 45)).toBeLessThan(21); // capped
});

it('a ball looks bigger the higher it is', () => {
  expect(ballSize(1)).toBe(1);
  expect(ballSize(9)).toBeGreaterThan(1.3);
  expect(ballSize(0.5)).toBe(1);
});

describe('the shadow under a ball', () => {
  it('gets smaller and darker all the way down from the top of the arc', () => {
    for (const distance of [20, 40, 60]) {
      const down = [0.5, 0.6, 0.7, 0.8, 0.9, 1].map(part => ballShadow(ballHeight(part, distance)));
      down.slice(1).forEach((s, i) => { expect(s.size).toBeLessThan(down[i].size); expect(s.light).toBeLessThan(down[i].light); });
      expect(down[0].size / down[5].size).toBeGreaterThan(1.6); // enough to see
    }
  });
  it('is never lighter than nothing or darker than black', () => {
    for (let h = 0; h <= 30; h++) { const { light } = ballShadow(h); expect(light).toBeGreaterThan(0); expect(light).toBeLessThan(1); }
  });
});
