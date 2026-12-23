import { expect, it } from 'vitest';
import { makeRng } from '../../src/game/rng';

it('repeats the same numbers for the same seed', () => {
  const a = makeRng(7), b = makeRng(7);
  const first = [a(), a(), a()];
  expect([b(), b(), b()]).toEqual(first);
  expect(first.every(n => n >= 0 && n < 1)).toBe(true);
});
