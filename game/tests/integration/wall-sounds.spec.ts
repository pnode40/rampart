// The page for choosing the explosion, as the owner opens it: play/wall-sounds.html, from disk.
import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

test('every button plays its own explosion, with a crumble that is lighter than the blast', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', e => problems.push(e.message));
  page.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) problems.push(`fetched ${r.url()}`); });
  await page.addInitScript(() => {
    const played: AudioBuffer[] = [], start = AudioBufferSourceNode.prototype.start;
    Object.assign(window, { played });
    AudioBufferSourceNode.prototype.start = function (...a: [number?, number?, number?]) { if (this.context instanceof AudioContext && !this.loop) played.push(this.buffer!); start.apply(this, a); };
  });
  await page.goto(pathToFileURL(resolve('../play/wall-sounds.html')).href);
  await expect(page.locator('button:disabled')).toHaveCount(0);
  expect(await page.content()).toContain('Copyright (c) 2026 Rupert Germann');
  type Heard = { played: AudioBuffer[] };
  const count = () => page.evaluate(() => (window as unknown as Heard).played.length);
  /** How loud the last one is in the blast and in the crumble after it, in dB, without what a small speaker cannot play. */
  const heard = () => page.evaluate(async () => {
    const buffer = (window as unknown as Heard).played.at(-1)!, c = new OfflineAudioContext(1, buffer.length, buffer.sampleRate), src = c.createBufferSource();
    src.buffer = buffer;
    let last: AudioNode = src;
    for (let i = 0; i < 2; i++) { const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 300; last.connect(f); last = f; }
    last.connect(c.destination);
    src.start();
    const d = (await c.startRendering()).getChannelData(0), rate = buffer.sampleRate;
    const loud = (a: number, b: number) => { const part = d.slice(a * rate, b * rate); return 10 * Math.log10(part.reduce((s, v) => s + v * v, 0) / part.length + 1e-12); };
    return { blast: loud(0, 0.2), crumble: loud(0.6, 1.2) };
  });
  for (const name of ['A', 'B', 'C']) {
    const before = await count();
    await page.getByRole('button', { name: `Play ${name}`, exact: true }).click();
    expect(await count()).toBe(before + 1);
    const { blast, crumble } = await heard();
    expect(blast - crumble, `${name}: the crumble is lighter`).toBeGreaterThan(10);
    expect(blast - crumble, `${name}: the crumble can be heard`).toBeLessThan(32);
  }
  const before = await count();
  await page.locator('[data-volley=A]').click();
  await expect.poll(count, { timeout: 12000 }).toBeGreaterThanOrEqual(before + 10); // six cannons, and the walls
  expect(problems).toEqual([]);
});
