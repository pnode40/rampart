import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import rules from '../../data/config.json';
import { Cell, HOME, W, at, outside, isWalledIn, useBoard } from '../../src/game/board';
import { computerIntent, newComputer } from '../../src/game/computer';
import { STEP, newMatch, update, type Intent, type Match } from '../../src/game/match';
import { gapsAround } from '../../src/game/repair';
import { SHAPES } from '../../src/game/shapes';

const idle: Intent = { dx: 0, dy: 0, ax: 0, ay: 0, turn: 0, fire: false };
beforeAll(() => useBoard('big'));
afterAll(() => useBoard('small'));

/** The home castle's squares on the left side. */
const home = () => [at(HOME.x, HOME.y), at(HOME.x + 1, HOME.y), at(HOME.x, HOME.y + 1), at(HOME.x + 1, HOME.y + 1)];
/** Plays with the computer on one side, or both, until done says so. */
function play(m: Match, sides: (0 | 1)[], done: (m: Match) => boolean, seed = 1): Intent[] {
  const minds = sides.map(s => newComputer(s, seed + s)), asked: Intent[] = [];
  for (let i = 0; i < 60 * 60 * 10 && !done(m); i++) {
    const intents: [Intent, Intent] = [idle, idle];
    for (const mind of minds) asked.push(intents[mind.side] = computerIntent(mind, m, rules, STEP));
    update(m, intents, rules, STEP);
  }
  if (!done(m)) throw new Error('never got there');
  return asked;
}

describe('the gaps in a wall', () => {
  it('are none when it is closed', () => {
    expect(gapsAround(newMatch(rules, 1).board, 0, home(), true)).toEqual([]);
  });
  it('are as many squares as are missing, and filling them closes it', () => {
    const { board } = newMatch(rules, 1), holes = [at(HOME.x + 4, HOME.y), at(HOME.x + 4, HOME.y + 1), at(HOME.x - 3, HOME.y)];
    for (const i of holes) board.cells[i] = Cell.LAND;
    const gaps = gapsAround(board, 0, home(), true)!;
    expect(gaps.length).toBe(3);
    for (const i of gaps) board.cells[i] = Cell.WALL;
    expect(isWalledIn(outside(board, true), HOME.x, HOME.y)).toBe(true);
  });
  it('go around a burning square, and filling them closes the wall', () => {
    const { board } = newMatch(rules, 1), hole = at(HOME.x + 4, HOME.y);
    board.cells[hole] = Cell.LAND;
    board.burning[hole] = 1;
    for (const corners of [true, false]) {
      const gaps = gapsAround(board, 0, home(), corners)!;
      expect(gaps).not.toContain(hole);
      const fixed = { ...board, cells: board.cells.slice() };
      for (const i of gaps) fixed.cells[i] = Cell.WALL;
      expect(isWalledIn(outside(fixed, corners), HOME.x, HOME.y)).toBe(true);
    }
  });
  it('are 8 for a castle with no walls, or 12 when corners leak', () => {
    const { board } = newMatch(rules, 1), c = board.castles.find(t => t.side === 0 && !t.home)!;
    const inside = [at(c.x, c.y), at(c.x + 1, c.y), at(c.x, c.y + 1), at(c.x + 1, c.y + 1)];
    expect([true, false].map(corners => gapsAround(board, 0, inside, corners)!.length)).toEqual([8, 12]);
  });
});

describe('the computer', () => {
  it.each([0, 1] as const)('places its cannons and breaks walls as side %i', side => {
    const m = newMatch(rules, 1);
    play(m, [side], x => x.phase === 'regroup');
    expect(m.board.cannons.map(c => c.side)).toEqual([side, side]);
    expect(m.players[side].broken).toBeGreaterThan(3);
  });
  it('only asks for moves a player can make', () => {
    for (const i of play(newMatch(rules, 3), [0, 1], m => m.round === 2)) {
      expect(Math.max(Math.abs(i.dx), Math.abs(i.dy), Math.abs(i.turn))).toBeLessThanOrEqual(1);
      expect(Math.hypot(i.ax, i.ay)).toBeLessThanOrEqual(1 + 1e-9);
    }
  });
  it('closes a hole in its walls', () => {
    const m = newMatch(rules, 2);
    play(m, [1], x => x.phase === 'battle');
    for (let y = 0; y < 5; y++) m.board.cells[at(W - 1 - HOME.x - 4, HOME.y - 2 + y)] = Cell.LAND;
    play(m, [1], x => x.phase === 'check');
    expect(m.result!.safe[1]).toBeGreaterThan(0);
  });
  it('usually keeps its cannons as well as its castle, though the pieces can be unlucky', () => {
    let kept = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const m = newMatch(rules, seed);
      play(m, [1], x => x.phase === 'rebuild');
      for (const i of m.board.cells.keys()) if (m.board.cells[i] === Cell.WALL && i % W > W / 2 && i % 2) m.board.cells[i] = Cell.LAND; // every other wall is gone
      play(m, [1], x => x.phase === 'check', seed);
      const out = outside(m.board, true);
      expect(m.result!.safe[1]).toBeGreaterThan(0);
      kept += +m.board.cannons.some(c => c.side === 1 && isWalledIn(out, c.x, c.y));
    }
    expect(kept).toBeGreaterThanOrEqual(5);
  }, 60000);
  it('plays whole matches with every starting wall, and they end', () => {
    SHAPES.forEach(({ name }, i) => {
      const m = newMatch(rules, 10 + i, [name, SHAPES[(i + 1) % 4].name]);
      play(m, [0, 1], x => x.phase === 'over', i);
      expect(m.round).toBeGreaterThan(1);
    });
  }, 60000);
});
