import { afterEach, describe, expect, it } from 'vitest';
import config from '../../data/config.json';
import { Cell, H, RIVER, W, at, isWalledIn, landOf, newBoard, outside, useBoard, type BoardName } from '../../src/game/board';
import { STEP, canPlace, newMatch, rulesFor, update, type Intent, type Match } from '../../src/game/match';
import { heldCells } from '../../src/game/rebuild';
import { makeRng } from '../../src/game/rng';

afterEach(() => useBoard('small'));
const idle: Intent = { dx: 0, dy: 0, ax: 0, ay: 0, turn: 0, fire: false };
const both: BoardName[] = ['small', 'big'];
/** Walls next to a castle's four sides, and the four corners too if asked. */
function ring(b: ReturnType<typeof newBoard>, x: number, y: number, corners: boolean): number {
  let used = 0;
  for (let v = y - 1; v <= y + 2; v++) for (let u = x - 1; u <= x + 2; u++) {
    const edgeX = u === x - 1 || u === x + 2, edgeY = v === y - 1 || v === y + 2;
    if (!(edgeX || edgeY) || (edgeX && edgeY && !corners)) continue;
    b.cells[at(u, v)] = Cell.WALL;
    used++;
  }
  return used;
}

describe('the big board', () => {
  it('is 44 by 28, the same for both sides, with 28 walls and 3 castles a side', () => {
    useBoard('big');
    const b = newBoard();
    expect([W, H, b.cells.length, RIVER]).toEqual([44, 28, 1232, [20, 23]]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) expect(b.cells[at(x, y)]).toBe(b.cells[at(W - 1 - x, y)]);
    expect(b.cells.filter(c => c === Cell.WALL).length).toBe(56);
    expect(b.castles.map(c => [c.side, c.home]).sort().join(' ')).toBe('0,false 0,false 0,true 1,false 1,false 1,true');
  });

  it('puts the other castles further from home than the small one does', () => {
    const nearest = (name: BoardName) => {
      useBoard(name);
      const mine = newBoard().castles.filter(c => c.side === 0), home = mine.find(c => c.home)!;
      return Math.min(...mine.filter(c => !c.home).map(c => Math.hypot(c.x - home.x, c.y - home.y)));
    };
    expect(nearest('small')).toBeLessThan(9);
    expect(nearest('big')).toBeGreaterThan(11);
  });

  it('needs the corners too, so a castle takes 12 walls instead of 8', () => {
    for (const [name, corners, squares, safe] of [['small', false, 8, true], ['big', false, 8, false], ['big', true, 12, true]] as const) {
      useBoard(name);
      const b = newBoard(), c = b.castles.find(k => !k.home && k.side === 0)!;
      expect(ring(b, c.x, c.y, corners)).toBe(squares);
      expect(isWalledIn(outside(b, rulesFor(config, name).cornersCountAsClosed), c.x, c.y)).toBe(safe);
    }
  });
});

describe.each(both)('on the %s board', name => {
  const rules = rulesFor(config, name);
  const until = (m: Match, phase: Match['phase']) => { for (let i = 0; m.phase !== phase; i++) { update(m, [idle, idle], rules, STEP); if (i > 9999) throw new Error(m.phase); } };

  it('every start spot is useful and mirrored', () => {
    useBoard(name);
    const m = newMatch(rules, 1);
    for (const p of m.players) expect([p.left, canPlace(m, p.side, p.x, p.y, rules)]).toEqual([2, true]);
    expect(m.players[0].x + m.players[1].x).toBe(W - 2);
    until(m, 'battle');
    for (const p of m.players) expect(m.board.cells[at(Math.floor(p.aimX), Math.floor(p.aimY))]).toBe(Cell.WALL);
    m.stackedPieces = Array(200).fill(0); // single squares
    until(m, 'rebuild');
    const [a, b] = m.players;
    expect(a.x + b.x).toBe(W - 1);
    expect(m.board.cells[at(a.x - 1, a.y)]).toBe(Cell.WALL);
    expect(heldCells(m, 0)).toEqual([[a.x, a.y]]);
  });

  it('aims reach every column of the other side and never the river', () => {
    useBoard(name);
    const m = newMatch(rules, 1);
    until(m, 'battle');
    for (const way of [1, -1]) {
      for (let i = 0; i < 300; i++) update(m, [{ ...idle, ax: way }, { ...idle, ax: way }], rules, STEP);
      expect(m.players.map(p => Math.floor(p.aimX))).toEqual([landOf(1)[way === 1 ? 1 : 0], landOf(0)[way === 1 ? 1 : 0]]);
    }
  });

  it('12 whole matches of random play all end, and never break the board', () => {
    useBoard(name);
    for (let seed = 1; seed <= 12; seed++) {
      const m = newMatch(rules, seed), rnd = makeRng(seed * 7919), pick = () => Math.floor(rnd() * 3) - 1;
      const calm = seed % 4 === 0 ? 0.002 : 0.12;
      const held: Intent[] = [idle, idle];
      for (let n = 0; m.phase !== 'over' && n < 60 * 60 * 10; n++) {
        update(m, [0, 1].map(s => {
          if (n % 20 === s) held[s] = { ...idle, ax: pick() * 0.7, ay: pick() * 0.7 };
          const tap = n % 6 === 0;
          return { ...held[s], dx: tap ? pick() : 0, dy: tap ? pick() : 0, turn: (rnd() < 0.05 ? 1 : 0) as 0 | 1, fire: rnd() < calm };
        }) as [Intent, Intent], rules, STEP);
      }
      expect(m.phase).toBe('over');
      for (let y = 0; y < H; y++) for (let x = RIVER[0]; x <= RIVER[1]; x++) expect(m.board.cells[at(x, y)]).toBe(Cell.WATER);
      expect(m.board.cells.filter(c => c === Cell.CASTLE).length).toBe(24);
      expect(m.board.cells.filter(c => c === Cell.CANNON).length).toBe(m.board.cannons.length * 4);
    }
  });
});
