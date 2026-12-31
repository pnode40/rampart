import { describe, expect, it } from 'vitest';
import { TUNES, type WhistleName } from '../../src/whistle-voice';

const NAMES: WhistleName[] = ['A', 'B', 'C', 'before'];
const flight = (name: WhistleName, side: 0 | 1 = 0, distance = 40) => Array.from({ length: 101 }, (_, i) => TUNES[name]({ side, part: i / 100, distance }));

describe.each(NAMES)('whistle %s', name => {
  it('starts and ends silent, and is never louder than full', () => {
    for (const distance of [8, 40, 75]) {
      const all = flight(name, 0, distance);
      expect(all[0].loud).toBe(0);
      expect(all[100].loud).toBe(0);
      for (const t of all) { expect(t.loud).toBeGreaterThanOrEqual(0); expect(t.loud).toBeLessThanOrEqual(1); }
    }
  });
  it('can be heard on a small speaker, and stays out of the shrill range', () => {
    for (const side of [0, 1] as const) for (const t of flight(name, side)) { expect(t.pitch).toBeGreaterThan(220); expect(t.pitch).toBeLessThan(2300); }
  });
  it('is lower for Red', () => {
    const [blue, red] = [flight(name, 0), flight(name, 1)];
    blue.forEach((t, i) => expect(red[i].pitch).toBeLessThan(t.pitch));
  });
});

it('the falling shell falls all through the second half, and is quiet before', () => {
  const all = flight('A');
  for (let i = 51; i <= 100; i++) expect(all[i].pitch).toBeLessThan(all[i - 1].pitch);
  expect(all[20].loud).toBeLessThan(all[80].loud / 4);
});
it('the tumbling iron flutters faster as it comes down', () => {
  const all = flight('C');
  expect(all[95].flutter).toBeGreaterThan(all[30].flutter * 2);
});
