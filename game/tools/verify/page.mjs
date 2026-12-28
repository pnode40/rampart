// Plays the real page (../play/rampart.html) in a hidden browser with nobody at the controls.
//   npm run verify:page                                      one whole match, checked against the rules-only run
//   npm run verify:page -- --round 5 --phase battle --shot /tmp/r5.png     jump there and take a picture
// Options: --seed 1 (which match), --foe accurate|normal, --live 1.5 (seconds of game time to play before the picture), --file PATH
import { resolve, dirname } from 'node:path';
import { existsSync, mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { build, runnerImport } from 'vite';

const PHASES = ['cannons', 'ready', 'battle', 'regroup', 'rebuild', 'check'];
const { values: args } = parseArgs({ options: { seed: { type: 'string', default: '1' }, foe: { type: 'string', default: 'normal' }, round: { type: 'string' }, phase: { type: 'string', default: 'cannons' },
  live: { type: 'string', default: '1.5' }, shot: { type: 'string' }, file: { type: 'string', default: '../play/rampart.html' } } });
const here = dirname(fileURLToPath(import.meta.url));
const { module: run } = await runnerImport(resolve(here, 'run.ts'), { configFile: false, logLevel: 'error' });
const seed = Number(args.seed), round = args.round === undefined ? null : Number(args.round), live = Number(args.live);
const need = (ok, words) => { if (!ok) { console.error(words); process.exit(2); } };
need(Number.isInteger(seed) && seed > 0, '--seed must be a whole number, 1 or more');
need(round === null || (Number.isInteger(round) && round >= 1 && round <= run.settings.rounds), `--round must be 1 to ${run.settings.rounds}`);
need(PHASES.includes(args.phase), `--phase must be one of ${PHASES.join(', ')}`);
need(args.foe in run.FOES, `--foe must be one of ${Object.keys(run.FOES).join(', ')}`);
need(live >= 0, '--live must be a number of seconds');
need(existsSync(args.file), `No file at ${resolve(args.file)}. Run npm run release first`);

const made = await build({ configFile: false, logLevel: 'error', build: { write: false, minify: false, lib: { entry: resolve(here, 'autopilot.ts'), name: 'Autopilot', formats: ['iife'] } } });
const autopilot = [made].flat()[0].output[0].code;
const chrome = process.env.PAGE_SHOT_BROWSER || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
const browser = await chromium.launch({ executablePath: chrome, args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader'] });
const problems = [];

/** Opens the page with the autopilot as Blue. With manual, the game moves only when told to. */
async function open(n, manual) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('pageerror', e => problems.push(e.message));
  page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) problems.push(`fetched ${r.url()}`); });
  await page.addInitScript(() => { navigator.getGamepads = () => []; });
  await page.goto(`${pathToFileURL(resolve(args.file)).href}?seed=${n}${manual ? '&manual=1' : ''}`);
  await page.waitForFunction(() => typeof window.game?.step === 'function');
  await page.addScriptTag({ content: autopilot });
  return page;
}
const about = page => page.evaluate(() => {
  const m = window.game.state;
  return { scene: window.game.scene, round: m.round, phase: m.phase, secondsLeft: Math.round(m.timeLeft * 10) / 10, balls: m.balls.length,
    cannons: [0, 1].map(s => m.board.cannons.filter(c => c.side === s && c.active).length), result: m.result };
});

try {
  if (round === null) {
    const page = await open(seed, true);
    await page.evaluate(o => { Autopilot.start(o); Autopilot.skipTo(99, 'over'); }, { seed, foe: args.foe });
    const end = await about(page), sim = run.playLikePage(args.foe, seed);
    need(end.phase === 'over', `FAILED: the match stopped in round ${end.round}, ${end.phase}`);
    const winner = ['blue', 'red'][end.result.winner] ?? 'draw';
    console.log(`Match ${seed} finished in the real page after round ${end.round}. Winner: ${winner} (${end.result.by}). Castles held: Blue ${end.result.safe[0]}, Red ${end.result.safe[1]}.`);
    const agree = winner === sim.winner && end.result.by === sim.by && end.round === sim.rounds.length && await page.evaluate(() => Autopilot.finalBoard()) === sim.finalBoard;
    console.log(agree ? 'The rules-only run of the same match ended with the same board, square for square.' : `DIFFERENT: the rules-only run ended with ${sim.winner} (${sim.by}) after round ${sim.rounds.length}, or with other squares. Is ${args.file} up to date? npm run release rebuilds it.`);
    if (!agree) process.exitCode = 1;
    if (args.shot) await shoot(page);
  } else {
    let page, n = seed, there = false;
    for (; n < seed + 20 && !there; n++) { // a match can end before a late round, so try the next one
      await page?.close();
      page = await open(n, live === 0);
      there = await page.evaluate(([o, r, p]) => { Autopilot.start(o); return Autopilot.skipTo(r, p); }, [{ seed: n, foe: args.foe }, round, args.phase]);
    }
    need(there, `FAILED: none of matches ${seed} to ${n - 1} lasted until round ${round}`);
    console.log(`Match ${n - 1} reached round ${round}, ${args.phase}.`);
    if (live > 0) await page.evaluate(() => Autopilot.played()).then(from => page.waitForFunction(end => Autopilot.played() >= end, from + live, { timeout: 120000, polling: 50 }));
    console.log('Now:', JSON.stringify(await about(page)));
    if (args.shot) await shoot(page);
  }
} finally { await browser.close(); }
async function shoot(page) { mkdirSync(dirname(resolve(args.shot)), { recursive: true }); await page.screenshot({ path: args.shot }); console.log(`Picture: ${resolve(args.shot)}`); }
console.log(problems.length ? `FAILED, page errors:\n${[...new Set(problems)].join('\n')}` : 'No page errors, and nothing was fetched from the internet.');
if (problems.length) process.exitCode = 1;
