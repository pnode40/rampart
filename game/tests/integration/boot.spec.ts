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
  expect(await scene(page)).toBe('choose');
  await pad(page, 0, []); await pad(page, 1, []);
  await pad(page, 0, [0]); await pad(page, 1, [0]);
  expect(await scene(page)).toBe('play');
}
/** Both sides join on the keyboard and keep the walls they are shown. */
async function joinTwoKeys(page: Page): Promise<void> {
  for (const next of ['choose', 'play']) {
    await key(page, 'Space'); await key(page, 'Enter');
    expect(await scene(page)).toBe(next);
  }
}

test('boots to the join screen with no errors and nothing fetched @boot', async ({ page }) => {
  await open(page);
  expect(await scene(page)).toBe('join');
  await expect(page.getByRole('heading', { name: 'Rampart Versus' })).toBeVisible();
  await expect(page.getByText('open the saved file instead')).toBeVisible();
  const version = (await page.locator('.version').textContent())!, when = new Date(version.replace('Version from ', '').replace(' at ', ' '));
  expect(version).toMatch(/^Version from [A-Z][a-z]+ \d+, 20\d\d/);
  expect(when.getTime()).toBeGreaterThan(Date.UTC(2026, 11, 28));
  expect(when.getTime()).toBeLessThan(Date.now() + 60000);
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
  await joinTwoKeys(page);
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
  await steps(page, 240);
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

test('plays on the 72 by 48 board, where a missing corner keeps the walls closed', async ({ page }) => {
  await open(page, 'manual=1');
  expect((await state(page)).board.cells.length).toBe(72 * 48);
  await joinTwoKeys(page);
  const knock = (x: number, y: number) => page.evaluate(i => { (window.game!.state as Match).board.cells[i] = 0; window.game!.step(); }, y * 72 + x);
  await knock(14, 20); // the corner
  await expect(page.locator('#side0 .castles')).toHaveText('1');
  await knock(17, 20);
  await expect(page.locator('#side0 .castles')).toHaveText('0');
  await until(page, 'over');
  await expect(page.getByRole('heading', { name: 'Red wins!' })).toBeVisible();
});

test('the wall that lights up is the wall that gets hit, standing still or gliding', async ({ page }) => {
  await open(page, 'manual=1&seed=3');
  await joinTwoKeys(page);
  await key(page, 'Space'); await key(page, 'Enter');
  await until(page, 'battle');
  const shots = await page.evaluate(() => {
    interface Marks { aims: { ring: [number, number]; lit: [number, number] | null; miss: [number, number] | null }[]; landings: { side: number; x: number; y: number }[] }
    const g = window.game!, m = g.state as Match, marks = () => g.marks!() as Marks, me = m.players[0];
    const walls = [...m.board.cells].flatMap((c, i) => (c === 2 && i % 72 > 36 ? [i] : []));
    const keys = ['KeyA', 'KeyD', 'KeyW', 'KeyS'], out: { wrong: string; wall: boolean; gliding: boolean }[] = [];
    for (let n = 0; n < 48; n++) {
      const gliding = n % 2 === 1, from = walls[(n * 7) % walls.length], held = keys[(n >> 1) % 4];
      me.aimX = from % 72 + 0.5; me.aimY = Math.floor(from / 72) + 0.5;
      m.timeLeft = 15; m.board.cannons.forEach(c => { c.reload = 0; });
      g.hold(held, true); g.step(gliding ? 11 + n % 5 : 1); // long enough to glide, or a tap
      if (!gliding) { g.hold(held, false); g.step(10); }
      const { lit, miss, ring } = marks().aims[0], shown = (lit ?? miss)!.map(Math.round), at = shown[1] * 72 + shown[0];
      const before = m.board.cells.slice();
      g.press('Space'); g.step(1);
      g.hold(held, false);
      const ball = m.balls.at(-1)!, spot = marks().landings.find(l => l.side === 0)!;
      while (m.balls.length) g.step(1, false);
      const broke = [...before].flatMap((c, i) => (c !== m.board.cells[i] ? [i] : [])), want = lit ? [at] : [];
      const wrong = [
        ball.x !== shown[0] || ball.y !== shown[1] ? 'ball' : '', Math.round(spot.x) !== shown[0] || Math.round(spot.y) !== shown[1] ? 'landing mark' : '',
        broke.join() !== want.join() ? `broke ${broke} not ${want}` : '', Math.floor(ring[0]) !== shown[0] || Math.floor(ring[1]) !== shown[1] ? 'ring' : '',
        !!lit === !!miss || !!lit !== (before[at] === 2) ? 'both or wrong mark' : ''].filter(Boolean).join(', ');
      m.board.cells.set(before);
      out.push({ wrong, wall: !!lit, gliding });
    }
    return out;
  });
  expect(shots.filter(s => s.wrong)).toEqual([]);
  for (const gliding of [true, false]) expect(shots.filter(s => s.wall && s.gliding === gliding).length).toBeGreaterThan(4);
});

for (const who of [0, 1] as const) test(`a wall ${['Blue', 'Red'][who]} aims at can be seen to be lit, whatever kind of wall it is, and so can a landing mark`, async ({ page }) => {
  test.setTimeout(60000); // it draws a picture for each wall
  await page.emulateMedia({ reducedMotion: 'reduce' }); // the river stands still, or its foam would be counted as light
  await page.setViewportSize({ width: 1200, height: 700 });
  await open(page, 'manual=1&seed=3');
  await joinTwoKeys(page);
  await key(page, 'Space'); await key(page, 'Enter');
  await until(page, 'battle');
  const seen = await page.evaluate(who => {
    const g = window.game!, m = g.state as Match, canvas = document.querySelector('canvas')!, copy = document.createElement('canvas'), pen = copy.getContext('2d', { willReadFrequently: true })!;
    copy.width = canvas.width; copy.height = canvas.height;
    // A lone square, two ends, a corner, a T, a cross and a solid block, on both sides, beside the walls already there.
    const x0 = who ? 6 : 60;
    for (const [x, y] of [[0, 38], [3, 38], [4, 38], [0, 41], [1, 41], [0, 42], [4, 41], [5, 41], [6, 41], [5, 42], [4, 45], [5, 45], [6, 45], [5, 44], [5, 46], [0, 45], [1, 45], [0, 46], [1, 46]]) m.board.cells[y * 72 + x0 + x] = 2;
    /** Pixels in the light's colour. The crosshair's own flat colour does not count. */
    const count = (side: number): number => {
      pen.drawImage(canvas, 0, 0);
      const d = pen.getImageData(0, 0, copy.width, copy.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) {
        const [r, gr, b] = [d[i], d[i + 1], d[i + 2]];
        const flat = side === 0 ? Math.abs(r - 25) + Math.abs(gr - 243) + Math.abs(b - 255) : Math.abs(r - 255) + Math.abs(gr - 61) + Math.abs(b - 240);
        if (flat > 6 && (side === 0 ? r < 170 && gr > 160 && b > 160 && gr - r > 50 : r > 160 && b > 160 && gr < 190 && r - gr > 45)) n++;
      }
      return n;
    };
    const out: { side: number; i: number; aim: number; landing: number }[] = [], away = [[45, 2], [20, 2]];
    let none = -1;
    [...m.board.cells].forEach((c, i) => {
      const side = i % 72 > 36 ? 0 : 1;
      if (c !== 2 || side !== who || (Math.floor(i / 72) < 36 && i % 2)) return; // every other one of the starting walls
      const me = m.players[side], put = (x: number, y: number) => { me.aimX = x + 0.5; me.aimY = y + 0.5; };
      m.timeLeft = 15; m.balls = [];
      if (none < 0) { put(away[side][0], away[side][1]); g.step(1); none = count(side); }
      put(i % 72, Math.floor(i / 72)); g.step(1); const aim = count(side) - none;
      put(away[side][0], away[side][1]);
      m.balls = [{ side: side as 0 | 1, fromX: 36, fromY: 2, x: i % 72, y: Math.floor(i / 72), time: 0, flight: 99 }];
      g.step(1); const landing = count(side) - none;
      out.push({ side, i, aim, landing });
    });
    return out;
  }, who);
  expect(seen.length).toBeGreaterThan(25);
  const low = (what: 'aim' | 'landing') => seen.toSorted((a, b) => a[what] - b[what]).slice(0, 6).map(s => `${s.side}@${s.i % 72},${Math.floor(s.i / 72)}:${s[what]}`).join(' ');
  console.log('least lit:', low('aim'), '| landing:', low('landing'));
  for (const s of seen) { expect(s.aim, `aim at ${s.i}`).toBeGreaterThan(40); expect(s.landing, `landing at ${s.i}`).toBeGreaterThan(20); }
});

test('the ring is on the aim in every picture, and a quick key press moves it one square', async ({ page }) => {
  await open(page, 'manual=1');
  await joinTwoKeys(page);
  await key(page, 'Space'); await key(page, 'Enter');
  await until(page, 'battle');
  const moved = await page.evaluate(() => {
    const g = window.game!, m = g.state as Match, ring = () => (g.marks!() as { aims: { ring: [number, number] }[] }).aims[0].ring, start = ring(), off: number[] = [];
    g.hold('KeyD', true); g.step(4); g.hold('KeyD', false); g.step(20);
    const tap = ring()[0] - start[0];
    g.hold('KeyD', true);
    for (let i = 0; i < 40; i++) { g.step(1); off.push(Math.abs(ring()[0] - m.players[0].aimX)); }
    return { tap, off: Math.max(...off), far: ring()[0] - start[0] };
  });
  expect(moved.tap).toBeCloseTo(1, 5);
  expect(moved.off).toBeLessThan(1e-4);
  expect(moved.far).toBeGreaterThan(5);
});

test('each side chooses its walls and towers, and they are the ones played', async ({ page }) => {
  await open(page, 'manual=1');
  await key(page, 'Space'); await key(page, 'Enter');
  await expect(page.getByRole('heading', { name: 'Choose your walls' })).toBeVisible();
  const tap = async (code: string) => { await key(page, code); await steps(page, 12); };
  await tap('KeyD'); await tap('ArrowLeft'); await tap('ArrowDown');
  await expect(page.locator('.seat.s0')).toContainText('Cross. Most towers, tightest inside. Pointed towers. Still choosing');
  await expect(page.locator('.seat.s1')).toContainText('Tall. Longest front, thin from front to back. Pointed towers.');
  await key(page, 'Space');
  await expect(page.locator('.seat.s0')).toContainText('Locked in');
  await tap('KeyD'); // changing the walls takes the choice back
  await key(page, 'Enter');
  expect(await scene(page)).toBe('choose');
  await tap('KeyA'); await key(page, 'Space');
  expect(await scene(page)).toBe('play');
  const m = await state(page);
  expect([m.shapes, m.round, m.phase]).toEqual([['cross', 'tall'], 1, 'cannons']);
  for (const side of [0, 1]) await expect(page.locator(`#side${side} .castles`)).toHaveText('1');
});

test('a side that does not rebuild loses, and a press starts a new match', async ({ page }) => {
  await open(page);
  await joinTwoKeys(page);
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
  expect(await scene(page)).toBe('choose');
  await key(page, 'Space'); await key(page, 'Enter');
  const again = await state(page);
  expect([again.phase, again.round, again.board.cannons.length, again.result]).toEqual(['cannons', 1, 0, null]);
  await expect(page.locator('#side1 .castles')).toHaveText('1');
});

test('says so while rebuilding when a side has a castle but no room for a cannon', async ({ page }) => {
  await open(page, 'manual=1');
  await joinTwoKeys(page);
  const blue = page.locator('#side0 .warn'), red = page.locator('#side1 .warn');
  await expect(blue).toBeHidden();
  await until(page, 'rebuild');
  await expect(blue).toBeHidden(); // the starting walls have room
  // Every free square inside the starting walls becomes wall.
  await page.evaluate(() => {
    const { board } = window.game!.state as Match, home = board.castles.find(c => c.side === 0 && c.home)!;
    for (let y = -2; y <= 3; y++) for (let x = -2; x <= 3; x++) { const i = (home.y + y) * 72 + home.x + x; if (board.cells[i] === 0) board.cells[i] = 2; }
    window.game!.step();
  });
  await expect(page.locator('#side0 .castles')).toHaveText('1');
  await expect(blue).toHaveText('No room for a cannon');
  await expect(blue).toBeVisible();
  await expect(red).toBeHidden();
  await until(page, 'check');
  await expect(blue).toBeHidden();
});

test('one player with one controller plays the computer, and the next match too', async ({ page }) => {
  await open(page, 'manual=1&seed=5');
  await pad(page, 0, []);
  await expect(page.getByText('Playing alone?')).toBeVisible();
  await pad(page, 0, [3]); await pad(page, 0, []);
  expect(await scene(page)).toBe('choose');
  await expect(page.locator('.seat.s1')).toContainText('Played by the computer');
  const start = async () => { await pad(page, 0, [0]); await pad(page, 0, []); expect(await scene(page)).toBe('play'); };
  await start();
  await until(page, 'battle');
  expect((await state(page)).board.cannons.map(c => c.side)).toEqual([1, 1]);
  await until(page, 'regroup');
  expect((await state(page)).players[1].broken).toBeGreaterThan(0);
  await until(page, 'over');
  await expect(page.getByRole('heading', { name: 'Red wins!' })).toBeVisible(); // this player never rebuilt
  await steps(page, 60);
  await pad(page, 0, [0]); await pad(page, 0, []);
  await expect(page.locator('.seat.s1')).toContainText('Played by the computer');
  await start();
});

test('a player who picks the computer with C can choose walls and play with the controller or the arrow keys', async ({ page }) => {
  await open(page, 'manual=1&seed=5');
  await pad(page, 0, []);
  await key(page, 'KeyC');
  expect(await scene(page)).toBe('choose');
  await pad(page, 0, [], [1, 0]); await pad(page, 0, [], [0, 0], 15);
  await expect(page.locator('.seat.s0')).toContainText('Cross');
  await key(page, 'ArrowRight'); await steps(page, 15);
  await expect(page.locator('.seat.s0')).toContainText('Wide');
  await pad(page, 0, [0]); await pad(page, 0, []);
  expect(await scene(page)).toBe('play');
  await pad(page, 0, [0]); await pad(page, 0, []);
  expect((await state(page)).board.cannons.filter(c => c.side === 0).length).toBe(1);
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
  await expect.poll(() => scene(page)).toBe('choose');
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

test('a whistle follows its ball up and down, then stops, and a pause silences it', async ({ page }) => {
  await page.addInitScript(() => {
    const made: OscillatorNode[] = [], ended: OscillatorNode[] = [], create = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () { const o = create.call(this); made.push(o); o.addEventListener('ended', () => ended.push(o)); return o; };
    Object.assign(window, { made, ended });
  });
  await open(page, 'manual=1&seed=3');
  await page.keyboard.press('KeyN');
  await joinTwoKeys(page);
  await key(page, 'Space'); await key(page, 'Enter');
  await until(page, 'battle');
  const heard = await page.evaluate(async () => {
    const g = window.game!, m = g.state as Match, { made, ended } = window as unknown as { made: OscillatorNode[]; ended: OscillatorNode[] };
    const rest = (ms: number) => new Promise(done => setTimeout(done, ms));
    await rest(300);
    const before = made.length;
    g.press('Space'); g.step(1);
    const mine = made.slice(before), pitches: number[] = [], fired = m.balls.length;
    while (m.balls.length) { g.step(12); await rest(60); if (m.balls.length) pitches.push(mine.find(o => o.type === 'triangle' && o.frequency.value > 300)!.frequency.value); }
    g.step(1); await rest(400);
    const over = mine.every(o => ended.includes(o));
    m.board.cannons.forEach(c => { c.reload = 0; });
    const again = made.length;
    g.press('Space'); g.step(30); await rest(100); g.press('Escape'); g.step(1); await rest(400);
    const paused = made.slice(again);
    return { fired, pitches, over, silenced: paused.length > 0 && paused.every(o => ended.includes(o)) };
  });
  expect(heard.fired).toBe(1);
  const top = heard.pitches.indexOf(Math.max(...heard.pitches));
  expect(Math.abs(top - (heard.pitches.length - 1) / 2)).toBeLessThanOrEqual(2);
  expect(heard.pitches[top]).toBeGreaterThan(heard.pitches[0] * 1.3);
  expect(heard.pitches[top]).toBeGreaterThan(heard.pitches.at(-1)! * 1.3);
  expect(heard).toMatchObject({ over: true, silenced: true });
});

// ---- What a hit looks and sounds like -----------------------------------------------------
interface Seen { flashes: [number, number][]; camera: [number, number]; shadows: { size: number; light: number }[] }

/** Lands Blue's balls on Red's side one after another, and says what each one showed in the next pictures. */
const landed = (page: Page, squares: [number, number][]) => page.evaluate(list => {
  const g = window.game!, m = g.state as Match, seen = () => g.marks!() as Seen;
  return list.map(([x, y]) => {
    for (let i = 0; i < 6; i++) g.step(1); // the last shake and flash are over
    m.timeLeft = 15;
    const still = Math.hypot(...seen().camera);
    m.balls.push({ side: 0, fromX: 10, fromY: 20, x, y, time: 3, flight: 3.001 });
    g.step(1);
    const first = seen(), pictures = [first.flashes.length];
    for (let i = 0; i < 4; i++) { g.step(1); pictures.push(seen().flashes.length); }
    return { still, moved: Math.hypot(...first.camera), flash: first.flashes, pictures };
  });
}, squares);
/** Two walls in Red's starting ring, side by side and not at a corner. */
const twoWalls = (page: Page) => page.evaluate(() => {
  const { board } = window.game!.state as Match, home = board.castles.find(c => c.side === 1 && c.home)!;
  let x = home.x;
  while (board.cells[home.y * 72 + x] !== 2) x--;
  return [[x, home.y], [x, home.y + 1]] as [number, number][];
});
async function toBattle(page: Page): Promise<void> {
  await joinTwoKeys(page);
  await key(page, 'Space'); await key(page, 'Enter');
  await until(page, 'battle');
}

test('a broken wall flashes white for two pictures, and only the hit that opens a castle shakes the screen', async ({ page }) => {
  await open(page, 'manual=1&seed=3');
  await toBattle(page);
  const [a, b] = await twoWalls(page);
  const [opens, next, grass] = await landed(page, [a, b, [60, 5]]);
  expect(opens.flash).toEqual([a]);
  expect(next.flash).toEqual([b]);
  expect(opens.pictures).toEqual([1, 1, 0, 0, 0]);
  expect(grass.pictures).toEqual([0, 0, 0, 0, 0]);
  for (const { still } of [opens, next, grass]) expect(still).toBeLessThan(1e-12);
  expect(opens.moved).toBeGreaterThan(1e-9);
  expect(next.moved).toBeLessThan(1e-12);
  expect(grass.moved).toBeLessThan(1e-12);
});

test('the flash can be seen as white where the wall stood', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 700 });
  await open(page, 'manual=1&seed=3');
  await toBattle(page);
  const white = await page.evaluate(() => {
    const g = window.game!, m = g.state as Match, canvas = document.querySelector('canvas')!, copy = document.createElement('canvas'), pen = copy.getContext('2d', { willReadFrequently: true })!;
    copy.width = canvas.width; copy.height = canvas.height;
    const count = () => { pen.drawImage(canvas, 0, 0); const d = pen.getImageData(0, 0, copy.width, copy.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 250 && d[i + 1] > 250 && d[i + 2] > 250) n++; return n; };
    const walls = [...m.board.cells].flatMap((c, i) => (c === 2 && i % 72 > 36 && i % 3 === 0 ? [i] : [])), out: number[] = [];
    m.players[0].aimX = 60; m.players[0].aimY = 4;
    for (const i of walls) {
      for (let n = 0; n < 4; n++) g.step(1);
      m.timeLeft = 15;
      const none = count();
      m.balls.push({ side: 0, fromX: 10, fromY: 20, x: i % 72, y: Math.floor(i / 72), time: 3, flight: 3.001 });
      g.step(1);
      out.push(count() - none);
    }
    return out;
  });
  expect(white.length).toBeGreaterThan(5);
  for (const n of white) expect(n).toBeGreaterThan(120); // a square is about 16 pixels wide here
});

test('with reduced motion there is no flash and no shake', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 'manual=1&seed=3');
  await toBattle(page);
  const [opens] = await landed(page, await twoWalls(page));
  expect(opens.pictures).toEqual([0, 0, 0, 0, 0]);
  expect(opens.moved).toBe(0);
});

test('hits on one patch of ground rise in pitch, and the fifth thumps deep and shakes', async ({ page }) => {
  await page.addInitScript(() => {
    const starts: number[] = [], set = AudioParam.prototype.setValueAtTime, create = AudioContext.prototype.createOscillator, pitch = new WeakSet<AudioParam>();
    AudioContext.prototype.createOscillator = function () { const o = create.call(this); pitch.add(o.frequency); return o; };
    AudioParam.prototype.setValueAtTime = function (v, t) { if (pitch.has(this)) starts.push(v); return set.call(this, v, t); };
    Object.assign(window, { starts });
  });
  await open(page, 'manual=1&seed=3');
  await page.keyboard.press('KeyN');
  await toBattle(page);
  const heard = await page.evaluate(() => {
    const g = window.game!, m = g.state as Match, { starts } = window as unknown as { starts: number[] }, out: { pitches: number[]; moved: number }[] = [];
    for (let n = 0; n < 6; n++) {
      for (let i = 0; i < 6; i++) g.step(1);
      m.timeLeft = 15; // no last-seconds ticks
      starts.length = 0;
      m.balls.push({ side: 0, fromX: 10, fromY: 20, x: 60, y: 5, time: 3, flight: 3.001 });
      g.step(1);
      out.push({ pitches: [...starts], moved: Math.hypot(...(g.marks!() as Seen).camera) });
    }
    return out;
  });
  const [one, two, three, four, fire, burning] = heard, first = (h: { pitches: number[] }) => h.pitches[0];
  expect(first(two)).toBeGreaterThan(first(one)); expect(first(three)).toBeGreaterThan(first(two)); expect(first(four)).toBeGreaterThan(first(three));
  expect(Math.min(...fire.pitches)).toBeLessThan(130);
  expect(first(burning)).toBeLessThan(first(one));
  expect(fire.moved).toBeGreaterThan(1e-9);
  for (const h of [one, two, three, four, burning]) expect(h.moved).toBeLessThan(1e-12);
});

test('the shadow under a ball tightens and darkens as it comes down', async ({ page }) => {
  await open(page, 'manual=1&seed=3');
  await toBattle(page);
  const shadows = await page.evaluate(() => {
    const g = window.game!, m = g.state as Match;
    m.balls.push({ side: 0, fromX: 10, fromY: 20, x: 60, y: 5, time: 2, flight: 4 });
    return Array.from({ length: 7 }, () => { g.step(16); return (g.marks!() as Seen).shadows[0]; });
  });
  shadows.slice(1).forEach((s, i) => { expect(s.size).toBeLessThan(shadows[i].size); expect(s.light).toBeLessThan(shadows[i].light); });
});

test('the river moves, the land does not, and a pause or reduced motion stops the river', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 700 });
  const changed = () => page.evaluate(() => {
    const g = window.game!, canvas = document.querySelector('canvas')!, copy = document.createElement('canvas'), pen = copy.getContext('2d', { willReadFrequently: true })!;
    copy.width = canvas.width; copy.height = canvas.height;
    const take = () => { g.step(1); pen.drawImage(canvas, 0, 0); return pen.getImageData(0, 0, copy.width, copy.height).data; };
    take();
    const a = take(), b = take(), wide = copy.width;
    let river = 0, land = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 6) {
      const x = (i / 4) % wide / wide;
      if (x > 0.3 && x < 0.7) river++; else land++;
    }
    return { river, land };
  });
  await open(page, 'manual=1&seed=3');
  await joinTwoKeys(page);
  const playing = await changed();
  expect(playing.river).toBeGreaterThan(2000);
  expect(playing.land).toBe(0);
  await key(page, 'Escape');
  expect(await changed()).toEqual({ river: 0, land: 0 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await expect.poll(() => page.evaluate(() => typeof window.game?.step)).toBe('function');
  await joinTwoKeys(page);
  expect(await changed()).toEqual({ river: 0, land: 0 });
});
