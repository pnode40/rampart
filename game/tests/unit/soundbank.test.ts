import { describe, expect, it } from 'vitest';
import { RECIPES, Voices } from '../../src/soundbank';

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
