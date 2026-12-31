// The page for choosing the whistle, as the owner opens it: play/whistle-sounds.html, from disk.
import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

test('every button plays its own whistle, which stops when the ball lands or another is pressed', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', e => problems.push(e.message));
  page.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) problems.push(`fetched ${r.url()}`); });
  await page.addInitScript(() => {
    const live = new Set<AudioScheduledSourceNode>(), bangs: number[] = [], start = AudioScheduledSourceNode.prototype.start;
    Object.assign(window, { live, bangs });
    const watch = (node: AudioScheduledSourceNode) => { if (node.context instanceof AudioContext) { live.add(node); node.addEventListener('ended', () => live.delete(node)); } };
    OscillatorNode.prototype.start = function (...a) { watch(this); start.apply(this, a); };
    const play = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a: [number?, number?, number?]) { if (this.loop) watch(this); else if (this.context instanceof AudioContext) bangs.push(this.buffer!.duration); play.apply(this, a); };
  });
  await page.goto(pathToFileURL(resolve('../play/whistle-sounds.html')).href);
  await expect(page.locator('button:disabled')).toHaveCount(0);
  expect(await page.content()).toContain('Copyright (c) 2026 Rupert Germann');
  type Heard = { live: Set<AudioScheduledSourceNode>; bangs: number[] };
  /** Tones and air sounding now. */
  const parts = () => page.evaluate(() => { const all = [...(window as unknown as Heard).live]; return `${all.filter(n => n instanceof OscillatorNode).length} tones, ${all.filter(n => n instanceof AudioBufferSourceNode).length} air`; });
  for (const [name, want] of [['Play A', '2 tones, 1 air'], ['Play B', '0 tones, 2 air'], ['Play C', '4 tones, 1 air'], ['Play current', '2 tones, 0 air']]) {
    await page.getByRole('button', { name, exact: true }).click();
    await expect.poll(parts, name).toBe(want); // only this one: the one before has stopped
  }
  await expect.poll(parts, { timeout: 8000 }).toBe('0 tones, 0 air'); // it has landed
  expect(await page.evaluate(() => (window as unknown as Heard).bangs.length)).toBe(0);
  await page.locator('[data-volley=B]').click();
  await expect.poll(parts).toBe('0 tones, 8 air'); // four of the six balls, as in a match
  await expect.poll(() => page.evaluate(() => (window as unknown as Heard).bangs.length), { timeout: 10000 }).toBeGreaterThanOrEqual(10); // six cannons, and the walls: the game plays four at once
  await expect.poll(parts).toBe('0 tones, 0 air');
  expect(problems).toEqual([]);
});
