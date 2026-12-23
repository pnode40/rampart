import { describe, expect, it } from 'vitest';
import rules from '../../data/config.json';
import { Cell, H, W, at, type Side } from '../../src/game/board';
import { STEP, newMatch, update, type Intent, type Match } from '../../src/game/match';
import { startRebuild } from '../../src/game/rebuild';
import { makeRng } from '../../src/game/rng';

const idle: Intent = { dx: 0, dy: 0, ax: 0, ay: 0, turn: 0, fire: false };
const step = (m: Match) => update(m, [idle, idle], rules, STEP);
const until = (m: Match, phase: Match['phase']) => { for (let i = 0; m.phase !== phase; i++) { step(m); if (i > 60 * 60) throw new Error(`stuck in ${m.phase}`); } };
const breakHome = (m: Match, side: Side) => { m.board.cells[at(side === 0 ? 12 : 25, 10)] = Cell.LAND; };
/** Walls in the castle at the top of one side. */
function wallTop(m: Match, side: Side, wide = 0) {
  for (let y = 2 - wide; y <= 5; y++) for (let x = 2 - wide; x <= 5; x++) {
    if (x === 2 - wide || x === 5 || y === 2 - wide || y === 5) m.board.cells[at(side === 0 ? x : W - 1 - x, y)] = Cell.WALL;
  }
}
/** Plays round `round` to its check, after changing the board during the rebuild. */
function check(change: (m: Match) => void, round = 1): Match {
  const m = newMatch(rules, 1);
  m.round = round;
  startRebuild(m, rules);
  change(m);
  until(m, 'check');
  return m;
}

describe('the check after a rebuild', () => {
  it('goes on to the next round when both sides have a castle', () => {
    const m = check(() => {});
    expect(m.result).toMatchObject({ safe: [1, 1], winner: null });
    until(m, 'cannons');
    expect([m.round, m.result]).toEqual([2, null]);
  });

  it.each([[0, 1], [1, 0]] as [Side, Side][])('side %i loses with no castle walled in', (loser, winner) => {
    const m = check(x => breakHome(x, loser));
    expect(m.result).toMatchObject({ winner, by: 'lost' });
    until(m, 'over');
  });

  it('keeps a side in the match when only another castle is safe', () => {
    const m = check(x => { breakHome(x, 0); wallTop(x, 0, 2); });
    expect(m.result).toMatchObject({ safe: [1, 1], winner: null });
    until(m, 'cannons');
    expect(m.players.map(p => p.left)).toEqual([1, 2]);
  });

  it('is a draw when both lose their last castle together', () => {
    const m = check(x => { breakHome(x, 0); breakHome(x, 1); });
    expect(m.result).toMatchObject({ winner: 'draw', by: 'lost' });
  });
});

describe('after 8 rounds', () => {
  it('does not end after 7', () => {
    expect(check(x => wallTop(x, 0), 7).result!.winner).toBe(null);
  });
  it('most castles wins', () => {
    expect(check(x => wallTop(x, 1), 8).result).toMatchObject({ winner: 1, by: 'castles', safe: [1, 2] });
  });
  it('then most walled-in land', () => {
    expect(check(x => { wallTop(x, 0, 1); wallTop(x, 1); }, 8).result).toMatchObject({ winner: 0, by: 'land', safe: [2, 2], land: [45, 40] });
  });
  it('then it is a draw', () => {
    expect(check(() => {}, 8).result).toMatchObject({ winner: 'draw', by: 'tie', land: [36, 36] });
  });
});

it('a match where nobody shoots runs 8 whole rounds to a draw', () => {
  const m = newMatch(rules, 3);
  until(m, 'battle');
  for (let i = 0; i < 60 * 60 * 10 && m.phase !== 'over'; i++) step(m);
  expect([m.phase, m.round, m.result!.winner]).toEqual(['over', 8, 'draw']);
});

it('24 whole matches of random play all end, and never break the board', () => {
  const endings = new Set<string>();
  for (let seed = 1; seed <= 24; seed++) {
    const m = newMatch(rules, seed), rnd = makeRng(seed * 7919);
    const pick = () => Math.floor(rnd() * 3) - 1;
    // One side in four matches hardly shoots, so some matches last.
    const calm = seed % 4 === 0 ? 0.002 : 0.12;
    const held: Intent[] = [idle, idle];
    let steps = 0;
    for (; m.phase !== 'over' && steps < 60 * 60 * 10; steps++) {
      const intents = [0, 1].map(s => {
        if (steps % 20 === s) held[s] = { ...idle, ax: pick() * 0.7, ay: pick() * 0.7 };
        const tap = steps % 6 === 0;
        return { ...held[s], dx: tap ? pick() : 0, dy: tap ? pick() : 0, turn: (rnd() < 0.05 ? 1 : 0) as 0 | 1, fire: rnd() < calm };
      }) as [Intent, Intent];
      update(m, intents, rules, STEP);
    }
    expect(m.phase).toBe('over');
    endings.add(`${m.result!.winner} ${m.result!.by}`);
    for (let y = 0; y < H; y++) for (let x = 17; x <= 20; x++) expect(m.board.cells[at(x, y)]).toBe(Cell.WATER);
    expect(m.board.cells.filter(c => c === Cell.CASTLE).length).toBe(24);
    expect(m.board.cells.filter(c => c === Cell.CANNON).length).toBe(m.board.cannons.length * 4);
  }
  expect(endings.size).toBeGreaterThan(2);
});
