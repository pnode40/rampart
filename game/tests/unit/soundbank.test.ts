import { describe, expect, it } from 'vitest';
import { RECIPES, Voices, hitPitch } from '../../src/soundbank';

describe('many sounds at once', () => {
  it('plays a lone shot at full loudness', () => {
    expect(new Voices().ask('cannon', 10)).toBe(1);
  });
  it('leaves out a second copy in the same instant', () => {
    const v = new Voices();
    v.ask('cannon', 10);
    expect(v.ask('cannon', 10)).toBe(0);
    expect(v.ask('wall', 10)).toBe(1); // another sound is not held back
  });
  it('makes shots that come close together quieter, and caps them', () => {
    const v = new Voices(), loud = Array.from({ length: 8 }, (_, i) => v.ask('cannon', 10 + i * 0.06));
    expect(loud[1]).toBeLessThan(loud[0]);
    expect(loud.filter(Boolean)).toHaveLength(RECIPES.cannon.most);
  });
  it('is back to full loudness once the volley is over', () => {
    const v = new Voices();
    for (let i = 0; i < 8; i++) v.ask('cannon', 10 + i * 0.06);
    expect(v.ask('cannon', 13)).toBe(1);
  });
});

describe('hits on the same patch of ground', () => {
  it('sound higher each time, by enough to hear, until the fire', () => {
    const heard = [1, 2, 3, 4].map(hit => hitPitch(hit, 5));
    heard.slice(1).forEach((p, i) => expect(p / heard[i]).toBeGreaterThan(1.12)); // about two notes
  });
  it('sound lowest on ground that is already burning, which gains nothing', () => {
    expect(hitPitch(0, 5)).toBeLessThan(hitPitch(1, 5));
  });
  it('still rise if fires are set to need another number of hits', () => {
    for (const need of [1, 2, 3, 8]) for (let hit = 1; hit < need; hit++) { expect(hitPitch(hit, need)).toBeGreaterThan(hitPitch(hit - 1, need)); expect(hitPitch(hit, need)).toBeLessThan(500); }
  });
});
