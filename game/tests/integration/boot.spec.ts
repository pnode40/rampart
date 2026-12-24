// Playwright: the single-file build opened from disk, with made-up controllers.
// npm run smoke runs only the @boot test.
import { expect, test, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Match } from '../../src/game/match';

const problems: string[] = [];
test.beforeEach(() => { problems.length = 0; });
test.afterEach(() => { expect(problems).toEqual([]); });

/** Opens the build with no controllers. Page errors and anything fetched from a network fail the test. */
async function open(page: Page, query = 'manual=1&board=small'): Promise<void> {
  page.on('pageerror', e => problems.push(e.message));
  page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) problems.push(`fetched ${r.url()}`); });
  await page.addInitScript(() => {
    const list: unknown[] = [null, null, null, null];
    Object.assign(window, {
      setPad(index: number, held: number[] | null, stick = [0, 0]) {
        list[index] = held && {
          index, id: `Test pad ${index}`, mapping: 'standard', connected: true, axes: [...stick, 0, 0],
          buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: held.includes(i), value: +held.includes(i) })),
        };
      },
    });
    navigator.getGamepads = () => [...list] as Gamepad[];
  });
  await page.goto(`${pathToFileURL(resolve('dist-single/index.html')).href}?${query}`);
  // Until the game installs its hook, window.game is the canvas, so wait for the hook itself.
  await expect.poll(() => page.evaluate(() => typeof window.game?.step)).toBe('function');
}

/** Sets one controller (null unplugs it) and runs some steps. */
const pad = (page: Page, index: number, held: number[] | null, stick = [0, 0], steps = 1) =>
  page.evaluate(([i, h, s, n]) => {
    (window as unknown as { setPad: (...a: unknown[]) => void }).setPad(i as number, h, s);
    window.game!.step(n as number);
  }, [index, held, stick, steps] as const);
const key = (page: Page, code: string) => page.evaluate(c => { window.game!.press(c); window.game!.step(); }, code);
const steps = (page: Page, n: number) => page.evaluate(k => window.game!.step(k), n);
/** Runs until the match is in this phase, then draws. */
const until = (page: Page, phase: Match['phase']) => page.evaluate(want => {
  const g = window.game!;
  for (let i = 0; i < 6000 && (g.state as Match).phase !== want; i++) g.step(1, false);
  g.step();
  if ((g.state as Match).phase !== want) throw new Error(`never reached ${want}`);
}, phase);
const scene = (page: Page) => page.evaluate(() => window.game!.scene);
const state = (page: Page) => page.evaluate(() => window.game!.state) as Promise<Match>;

async function joinTwoPads(page: Page): Promise<void> {
  await pad(page, 0, []); await pad(page, 1, []);
  await pad(page, 0, [0]); await pad(page, 1, [0]);
  expect(await scene(page)).toBe('play');
}

test('boots to the join screen with no errors and nothing fetched @boot', async ({ page }) => {
  await open(page);
  expect(await scene(page)).toBe('join');
  await expect(page.getByRole('heading', { name: 'Rampart Versus' })).toBeVisible();
  await expect(page.getByText('open the saved file instead')).toBeVisible();
});

test('two controllers join, move and place cannons', async ({ page }) => {
  await open(page);
  await joinTwoPads(page);
  await steps(page, 5);
  expect((await state(page)).board.cannons).toEqual([]); // still holding the join button

  await pad(page, 0, []); await pad(page, 1, []);
  await pad(page, 0, [], [1, 0]); await pad(page, 0, []); // stick: one square right
  await pad(page, 1, [13]); await pad(page, 1, []); // d-pad: one square down
  expect((await state(page)).players.map(p => [p.x, p.y])).toEqual([[7, 8], [30, 9]]);

  await pad(page, 0, [0]); await pad(page, 0, []);
  await pad(page, 1, [0]); await pad(page, 1, []);
  expect((await state(page)).board.cannons).toMatchObject([{ x: 7, y: 8, side: 0 }, { x: 30, y: 9, side: 1 }]);
  await expect(page.locator('#side0 .left')).toHaveText('1');
});

test('the join screen shows what each controller sends, and fits a narrow window', async ({ page }) => {
  await page.setViewportSize({ width: 690, height: 660 });
  await open(page);
  await pad(page, 0, [0]); await pad(page, 1, []);
  await expect(page.getByText('Controller 1: playing Blue')).toBeVisible();
  await expect(page.getByText('Controller 2: nothing pressed yet')).toBeVisible();
  await pad(page, 1, [3]); await pad(page, 1, []);
  await expect(page.getByText('Controller 2: sent Y, needs A')).toBeVisible();
  expect(await scene(page)).toBe('join');
  for (const name of ['Blue', 'Red']) {
    const box = (await page.locator('#bar').getByRole('heading', { name }).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(690);
  }
});

test('one keyboard plays a whole round: place, battle, then round 2', async ({ page }) => {
  await open(page);
  await key(page, 'Space'); await key(page, 'Enter');
  for (const [move, fire] of [['KeyD', 'Space'], ['ArrowLeft', 'Enter']]) {
    await key(page, fire);
    await key(page, move); await steps(page, 2); await key(page, move);
    await key(page, fire);
  }
  expect((await state(page)).phase).toBe('ready');
  await expect(page.getByText('Get ready to fire')).toBeVisible();
  await key(page, 'Space');
  expect((await state(page)).balls).toEqual([]);

  await steps(page, 95);
  expect((await state(page)).phase).toBe('battle');
  await expect(page.locator('#side0 .left')).toHaveText('2');
  await key(page, 'Space'); await key(page, 'Space'); await key(page, 'Enter');
  expect((await state(page)).balls.length).toBe(3);
  await expect(page.locator('#side0 .left')).toHaveText('0');
  await steps(page, 120);
  expect((await state(page)).players.map(p => p.broken)).toEqual([1, 1]);
  await expect(page.locator('#side1 .castles')).toHaveText('0');

  await until(page, 'regroup');
  await expect(page.getByText('Rebuild your walls')).toBeVisible();
  await until(page, 'rebuild');
  await expect(page.locator('#side0')).toHaveClass(/danger/);
  await expect(page.locator('#side0 svg')).toBeVisible();

  // Both sides plug their hole: the piece starts one square to the river side of it.
  const hole = await page.evaluate(() => {
    const m = window.game!.state as Match;
    m.pieces.fill(0); // single squares
    window.game!.step();
    return m.players.map(p => p.piece);
  });
  expect(hole).toEqual([0, 0]);
  await key(page, 'KeyQ');
  expect((await state(page)).players[0].turn).toBe(3);
  await key(page, 'KeyA'); await key(page, 'ArrowRight');
  await key(page, 'Space'); await key(page, 'Enter');
  await expect(page.locator('#side0 .castles')).toHaveText('1');
  await expect(page.locator('#side1 .castles')).toHaveText('1');
  await until(page, 'check');
  await expect(page.getByText('Both sides hold. Round 2 is next')).toBeVisible();
  await until(page, 'cannons');
  const next = await state(page);
  expect([next.round, next.phase, next.players[0].left, next.board.cannons.length]).toEqual([2, 'cannons', 2, 4]);
});

test('starts on the big board, and X or B changes the board before and after a match', async ({ page }) => {
  await open(page, 'manual=1');
  const size = async () => (await state(page)).board.cells.length;
  expect(await size()).toBe(44 * 28);
  await expect(page.getByText('Big board')).toBeVisible();
  await pad(page, 0, [2]); await pad(page, 0, []);
  expect([await scene(page), await size()]).toEqual(['join', 38 * 22]);
  await expect(page.getByText('Small board')).toBeVisible();
  await key(page, 'KeyB');
  expect(await size()).toBe(44 * 28);

  await key(page, 'Space'); await key(page, 'Enter');
  await key(page, 'KeyB'); // not during a match
  expect([await scene(page), await size()]).toEqual(['play', 44 * 28]);
  await until(page, 'battle');
  await page.evaluate(() => { (window.game!.state as Match).board.cells[13 * 44 + 6] = 0; }); // a hole in Blue's wall
  await until(page, 'rebuild');
  await expect(page.getByText('Fill the corners too')).toBeVisible();
  await until(page, 'over');
  await steps(page, 60);
  await expect(page.getByText('for the small board')).toBeVisible();
  await key(page, 'KeyB');
  const next = await state(page);
  expect([next.board.cells.length, next.phase, next.round, next.players[0].left]).toEqual([38 * 22, 'cannons', 1, 2]);
});

test('on the big board a missing corner opens the walls', async ({ page }) => {
  await open(page, 'manual=1');
  await key(page, 'Space'); await key(page, 'Enter');
  await expect(page.locator('#side0 .castles')).toHaveText('1');
  await page.evaluate(() => { (window.game!.state as Match).board.cells[10 * 44 + 6] = 0; window.game!.step(); });
  await expect(page.locator('#side0 .castles')).toHaveText('0');
});

test('a side that does not rebuild loses, and a press starts a new match', async ({ page }) => {
  await open(page);
  await key(page, 'Space'); await key(page, 'Enter');
  await key(page, 'Space'); await until(page, 'battle');
  await key(page, 'Space');
  await until(page, 'check');
  await expect(page.getByText('Red has no castle left')).toBeVisible();
  await until(page, 'over');
  await expect(page.getByRole('heading', { name: 'Blue wins!' })).toBeVisible();
  await key(page, 'Enter'); // too soon: the winner stays on screen
  expect((await state(page)).phase).toBe('over');
  await steps(page, 60);
  await key(page, 'Enter');
  const again = await state(page);
  expect([again.phase, again.round, again.board.cannons.length, again.result]).toEqual(['cannons', 1, 0, null]);
  await expect(page.locator('#side1 .castles')).toHaveText('1');
});

test('losing focus in battle pauses it, and the timer stands still', async ({ page }) => {
  await open(page);
  await joinTwoPads(page);
  await steps(page, 720);
  expect((await state(page)).phase).toBe('battle');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  const left = (await state(page)).timeLeft;
  await steps(page, 60);
  expect([await scene(page), (await state(page)).timeLeft]).toEqual(['pause', left]);
});

test('unplugging pauses and says who, and the pad can come back under a new number', async ({ page }) => {
  await open(page);
  await joinTwoPads(page);
  const before = (await state(page)).timeLeft;
  await pad(page, 1, null, [0, 0], 120);
  await expect(page.getByRole('heading', { name: 'Red lost a controller' })).toBeVisible();
  await pad(page, 2, []); await pad(page, 2, [0]); await pad(page, 2, []);
  expect(await scene(page)).toBe('pause');
  await pad(page, 2, [9]);
  expect(await scene(page)).toBe('play');
  expect(before - (await state(page)).timeLeft).toBeLessThan(0.05); // the timer stood still
});

test('losing focus pauses and drops what was held', async ({ page }) => {
  await open(page);
  await joinTwoPads(page);
  await pad(page, 0, [], [1, 0]);
  await page.evaluate(() => { window.dispatchEvent(new Event('blur')); window.game!.step(); });
  expect(await scene(page)).toBe('pause');
  await key(page, 'Escape');
  const x = (await state(page)).players[0].x;
  await steps(page, 60);
  expect((await state(page)).players[0].x).toBe(x);
});

test('runs by itself with real key presses', async ({ page }) => {
  await open(page, 'board=small');
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  await expect.poll(() => scene(page)).toBe('play');
  await page.keyboard.press('KeyD');
  await expect.poll(async () => (await state(page)).players[0].x).toBe(7);
  await expect.poll(async () => (await state(page)).timeLeft).toBeLessThan(9.5);
});

test('the new sounds are made, play in a match and carry their notice', async ({ page }) => {
  await page.addInitScript(() => {
    const played: { seconds: number; peak: number }[] = [];
    Object.assign(window, { played });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a: [number?, number?, number?]) {
      if (this.context instanceof AudioContext && this.buffer) {
        const peak = this.buffer.getChannelData(0).reduce((m, v) => Math.max(m, Math.abs(v)), 0);
        played.push({ seconds: this.buffer.duration, peak });
      }
      start.apply(this, a);
    };
  });
  await open(page);
  expect(await page.content()).toContain('Copyright (c) 2026 Rupert Germann');
  await page.keyboard.press('KeyN'); // any real key lets the browser play sound
  await page.waitForTimeout(3000); // the sounds are made in the background
  await joinTwoPads(page);
  await until(page, 'battle');
  const played = await page.evaluate(() => (window as unknown as { played: { seconds: number; peak: number }[] }).played);
  const horn = played.find(p => Math.abs(p.seconds - 2) < 0.01), drums = played.find(p => Math.abs(p.seconds - 1.8) < 0.01);
  expect(horn?.peak).toBeCloseTo(0.6, 1);
  expect(drums?.peak).toBeCloseTo(0.65, 1);
});
