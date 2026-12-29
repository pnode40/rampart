// Plays many matches without a picture and reports how the computer opponent does, round by round.
//   npm run verify:matches                                  24 matches against each kind of opponent
//   npm run verify:matches -- --save ../docs/verify/NAME    also saves NAME.json and NAME.md
//   npm run verify:matches -- --compare ../docs/verify/NAME.json   shows then and now side by side
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { execSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { runnerImport } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const { module: run } = await runnerImport(resolve(here, 'run.ts'), { configFile: false, logLevel: 'error' });
if (!isMainThread) { // a helper: plays every so-manieth match, so the matches share out over the processors
  const { first, helpers, jobs } = workerData;
  for (let i = first; i < jobs.length; i += helpers) parentPort.postMessage([i, run.playNumber(...jobs[i])]);
  process.exit();
}

const { values: args } = parseArgs({ options: { matches: { type: 'string', default: '24' }, save: { type: 'string' }, compare: { type: 'string' } } });
const count = Number(args.matches);
if (!Number.isInteger(count) || count < 1) throw new Error('--matches must be a whole number, 1 or more');
const old = args.compare && JSON.parse(readFileSync(args.compare, 'utf8'));
if (old && old.matches !== count) throw new Error(`That file has ${old.matches} matches, so add --matches ${old.matches}`);

const sum = list => list.reduce((a, b) => a + b, 0);
const mean = list => (list.length ? Math.round(sum(list) / list.length * 100) / 100 : 0);
function summary(matches) {
  const row = list => ({ battles: list.length, noCannon: list.filter(r => r.working === 0).length, working: mean(list.map(r => r.working)), shutOut: mean(list.map(r => r.shutOut)),
    castles: mean(list.map(r => r.castles)), noRoom: list.filter(r => !r.roomForMore).length, redShots: mean(list.map(r => r.shots[1])), redBroke: mean(list.map(r => r.broken[1])), blueShots: mean(list.map(r => r.shots[0])), blueBroke: mean(list.map(r => r.broken[0])) });
  const all = matches.flatMap(m => m.rounds), last = Math.max(...all.map(r => r.round));
  return {
    wins: { blue: matches.filter(m => m.winner === 'blue').length, red: matches.filter(m => m.winner === 'red').length, draw: matches.filter(m => m.winner === 'draw').length },
    unfinished: matches.filter(m => m.by === 'unfinished').length,
    endedEarly: matches.filter(m => m.by === 'lost' && m.rounds.length < run.settings.rounds).length,
    longestFlight: Math.round(Math.max(...matches.map(m => m.longestFlight)) * 100) / 100,
    rounds: Array.from({ length: last }, (_, i) => ({ round: i + 1, ...row(all.filter(r => r.round === i + 1)) })),
    fromRound3: row(all.filter(r => r.round >= 3)),
  };
}

const git = cmd => execSync(`git ${cmd}`, { cwd: here, encoding: 'utf8' }).trim();
const result = { made: new Date().toISOString().slice(0, 10), commit: git('rev-parse --short HEAD'), gameFilesChanged: git('status --porcelain -- ../../src ../../data') !== '', matches: count, settings: run.settings, opponents: {} };
const foes = ['accurate', 'normal'], jobs = foes.flatMap(foe => Array.from({ length: count }, (_, i) => [foe, i + 1]));
const helpers = Math.min(availableParallelism(), jobs.length), done = [];
await Promise.all(Array.from({ length: helpers }, (_, first) => new Promise((ok, fail) => {
  new Worker(fileURLToPath(import.meta.url), { workerData: { first, helpers, jobs } })
    .on('message', ([i, match]) => { done[i] = match; }).on('error', fail).on('exit', ok);
})));
if (jobs.some((_, i) => !done[i])) throw new Error('A helper stopped before its matches were played');
foes.forEach((foe, f) => { const played = done.slice(f * count, (f + 1) * count); result.opponents[foe] = { ...summary(played), played }; });

const TITLES = { accurate: 'Against the accurate shooter (never misses, fires fast)', normal: 'Against itself (the same computer on both sides)' };
const share = r => (r.battles ? `${r.noCannon} of ${r.battles} (${Math.round(r.noCannon / r.battles * 100)}%)` : 'none played');
function report(res, was) {
  const lines = [`# Computer opponent: ${res.matches} matches of each kind`, '', `Made ${res.made} on commit ${res.commit}${res.gameFilesChanged ? ', with game files changed since that commit' : ''}. Red is the game's own computer. Every number is about Red unless it says Blue.`];
  if (was) lines.push('', `Shown as then → now. Then: ${was.made}, commit ${was.commit}.`);
  for (const foe of Object.keys(TITLES)) {
    const now = res.opponents[foe], then = was?.opponents[foe];
    const both = pick => { const b = then && pick(then); const a = pick(now); return then ? `${b ?? 'none'} → ${a}` : `${a}`; };
    const cells = get => [share, r => r.working, r => r.shutOut, r => r.castles, r => `${r.noRoom} of ${r.battles}`, r => r.redShots, r => r.redBroke, r => r.blueShots, r => r.blueBroke].map(f => both(s => { const r = get(s); return r && f(r); }));
    lines.push('', `## ${TITLES[foe]}`, '', `- Matches won by Red: ${both(s => s.wins.red)}. By Blue: ${both(s => s.wins.blue)}. Drawn: ${both(s => s.wins.draw)}. Never finished: ${both(s => s.unfinished)}.`,
      `- Ended before the last round because a side lost every castle: ${both(s => s.endedEarly)}.`, `- Longest cannonball flight: ${both(s => s.longestFlight)} seconds.`, '',
      '| Round | Battles with no working cannon | Working cannons | Cannons shut out | Castles held | No room for a new cannon | Shots | Walls broken | Blue shots | Walls Blue broke |', '|---|---|---|---|---|---|---|---|---|---|',
      ...now.rounds.map((r, i) => `| ${r.round} | ${cells(s => s.rounds[i]).join(' | ')} |`), `| **3 on** | ${cells(s => s.fromRound3).join(' | ')} |`);
  }
  return `${lines.join('\n')}\n`;
}
console.log(report(result, old));
if (old) {
  const strip = r => JSON.stringify(r.opponents);
  const changed = Object.keys(result.settings).filter(k => result.settings[k] !== old.settings[k]);
  console.log(strip(result) === strip(old) ? 'SAME: every match played out exactly as before.' : 'DIFFERENT: at least one match played out differently.');
  console.log(`Settings changed: ${changed.map(k => `${k} ${old.settings[k]} → ${result.settings[k]}`).join(', ') || 'none'}.`);
}
if (args.save) {
  mkdirSync(dirname(resolve(args.save)), { recursive: true });
  writeFileSync(`${args.save}.json`, `${JSON.stringify(result)}\n`);
  writeFileSync(`${args.save}.md`, report(result));
  console.log(`Saved ${args.save}.json and ${args.save}.md`);
}
if (Object.values(result.opponents).some(o => o.unfinished)) { console.error('FAILED: a match never finished.'); process.exitCode = 1; }
