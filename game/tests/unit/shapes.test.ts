import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import config from '../../data/config.json';
import { Cell, H, W, at, isWalledIn, newBoard, outside, sideOf, useBoard } from '../../src/game/board';
import { STEP, newMatch, update, type Intent } from '../../src/game/match';
import { startBattle } from '../../src/game/battle';
import { startRebuild } from '../../src/game/rebuild';
import { makeRng } from '../../src/game/rng';
import { SHAPES, cornersOf, wallsOf, type ShapeName } from '../../src/game/shapes';

const pairs = SHAPES.flatMap(a => SHAPES.map(b => [a.name, b.name] as const));
beforeAll(() => useBoard('big'));
afterAll(() => useBoard('small'));

describe('starting walls', () => {
  it.each(pairs)('%s against %s: equal walls and land, closed, and off the water', (a, b) => {
    const board = newBoard([a, b]), out = outside(board, true), walls = [0, 0], land = [0, 0];
    board.cells.forEach((cell, i) => {
      const side = sideOf(i % W, Math.floor(i / W));
      if (cell === Cell.WALL) walls[side]++; else if (!out[i]) land[side]++;
    });
    expect(walls).toEqual([28, 28]);
    expect(land).toEqual([36, 36]);
    for (const c of board.castles) expect(isWalledIn(out, c.x, c.y)).toBe(c.home);
    expect([...board.cells].filter(c => c === Cell.WATER)).toHaveLength(4 * H);
  });

  it.each(SHAPES.map(s => s.name))('%s is the same for both sides, turned halfway round', name => {
    const { cells } = newBoard([name, name]);
    for (let i = 0; i < cells.length; i++) expect(cells[i]).toBe(cells[cells.length - 1 - i]);
  });

  it.each(pairs)('%s against %s: a full round starts every marker in a useful place', (a, b) => {
    const match = newMatch(config, 5, [a, b]), out = outside(match.board, true);
    for (const p of match.players) {
      for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const i = at(p.x + x, p.y + y);
        expect([match.board.cells[i], out[i]]).toEqual([Cell.LAND, 0]);
      }
    }
    startBattle(match, config);
    for (const p of match.players) {
      const x = Math.floor(p.aimX), y = Math.floor(p.aimY);
      expect([match.board.cells[at(x, y)], sideOf(x, y)]).toEqual([Cell.WALL, 1 - p.side]);
    }
    startRebuild(match, config);
    for (const p of match.players) expect(match.board.cells[at(p.x, p.y)]).toBe(Cell.LAND);
  });

  it.each(pairs)('%s against %s: a whole match of random presses ends', (a, b) => {
    const rnd = makeRng(9), match = newMatch(config, 9, [a, b]);
    const way = (): number => Math.floor(rnd() * 3) - 1;
    const press = (): Intent => ({ dx: way(), dy: way(), ax: way(), ay: way(), turn: way() as Intent['turn'], fire: rnd() < 0.2 });
    for (let n = 0; match.phase !== 'over' && n < 60000; n++) update(match, [press(), press()], config, STEP);
    expect(match.phase).toBe('over');
    expect(match.result!.winner).not.toBeNull();
  });
});

describe('corner towers', () => {
  const count = (name: ShapeName): number => cornersOf(wallsOf(name), true).length;
  it('stand where the starting walls turn', () => {
    expect(cornersOf(wallsOf('square'), true).map(p => p.join())).toEqual(['-3,-3', '4,-3', '-3,4', '4,4']);
    expect([count('cross'), count('wide'), count('tall')]).toEqual([8, 4, 4]);
  });
  it('do not stand on straight walls, ends, junctions or lone squares', () => {
    expect(cornersOf([[0, 0]], true)).toEqual([]);
    expect(cornersOf([[0, 0], [1, 0], [2, 0]], true)).toEqual([]);
    expect(cornersOf([[0, 0], [1, 0], [2, 0], [1, 1]], true)).toEqual([]);
    expect(cornersOf([[0, 0], [1, 0], [0, 1]], true)).toEqual([[0, 0]]);
  });
  it('stand on the level run where two tips touch, only when that closes the wall', () => {
    const tips = [[0, 0], [1, 0], [2, 1], [2, 2]] as const;
    expect(cornersOf(tips, true)).toEqual([[1, 0]]);
    expect(cornersOf(tips, false)).toEqual([]);
  });
});
