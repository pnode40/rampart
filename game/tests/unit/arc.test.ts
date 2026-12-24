import { expect, it } from 'vitest';
import { ballHeight, ballSize } from '../../src/arc';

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
