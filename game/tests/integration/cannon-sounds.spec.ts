// The page for choosing a cannon sound, as the owner opens it: play/cannon-sounds.html, from disk.
import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

test('every button plays its own cannon, and the new ones carry on a laptop speaker', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', e => problems.push(e.message));
  page.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) problems.push(`fetched ${r.url()}`); });
  await page.addInitScript(() => {
    const played: AudioBuffer[] = [], start = AudioBufferSourceNode.prototype.start;
    Object.assign(window, { played });
    AudioBufferSourceNode.prototype.start = function (...a: [number?, number?, number?]) { if (this.context instanceof AudioContext && this.buffer) played.push(this.buffer); start.apply(this, a); };
  });
  await page.goto(pathToFileURL(resolve('../play/cannon-sounds.html')).href);
  await expect(page.locator('button:disabled')).toHaveCount(0);
  expect(await page.content()).toContain('Copyright (c) 2026 Rupert Germann');
  /** Loudness of the sound last played, in slices of 50 ms, with everything a small speaker cannot play taken out. */
  const heard = () => page.evaluate(async () => {
    const buffer = (window as unknown as { played: AudioBuffer[] }).played.at(-1)!, c = new OfflineAudioContext(1, buffer.length, buffer.sampleRate), src = c.createBufferSource();
    src.buffer = buffer;
    let last: AudioNode = src;
    for (let i = 0; i < 2; i++) { const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 200; last.connect(f); last = f; }
    last.connect(c.destination);
    src.start();
    const d = (await c.startRendering()).getChannelData(0), size = Math.round(buffer.sampleRate * 0.05);
    return Array.from({ length: Math.floor(d.length / size) }, (_, i) => Math.sqrt(d.slice(i * size, (i + 1) * size).reduce((s, v) => s + v * v, 0) / size));
  });
  const from = (list: number[], a: number, b: number) => Math.hypot(...list.slice(a * 20, b * 20)) / Math.sqrt((b - a) * 20);
  const tail = (list: number[]) => (list.findLastIndex(v => v > Math.max(...list) * 0.02) + 1) / 20; // 34 dB down
  await page.getByRole('button', { name: 'Play old' }).click();
  const old = await heard();
  for (const name of ['A', 'B', 'C']) {
    await page.getByRole('button', { name: `Play ${name}`, exact: true }).click();
    const now = await heard();
    expect(tail(now), `${name}'s tail`).toBeGreaterThanOrEqual(1.5);
    expect(tail(now), `${name}'s tail`).toBeLessThanOrEqual(2.05);
    expect(from(now, 0.3, 1), `${name} after the bang`).toBeGreaterThan(from(old, 0.3, 1) * 3);
  }
  const before = await page.evaluate(() => (window as unknown as { played: unknown[] }).played.length);
  await page.locator('[data-volley=A]').click();
  expect(await page.evaluate(() => (window as unknown as { played: unknown[] }).played.length)).toBe(before + 6);
  expect(problems).toEqual([]);
});
