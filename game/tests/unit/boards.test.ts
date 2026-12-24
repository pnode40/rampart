import { afterEach, describe, expect, it } from 'vitest';
import config from '../../data/config.json';
import { Cell, H, W, at, inBoard, isWalledIn, landOf, newBoard, outside, riverAt, sideOf, useBoard, type BoardName } from '../../src/game/board';
import { STEP, canPlace, newMatch, update, type Intent, type Match } from '../../src/game/match';
import { plantTrees } from '../../src/forest';
import { PIECES } from '../../src/game/pieces';
import { heldCells, startRebuild } from '../../src/game/rebuild';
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
  it('is 72 by 48, the same when turned halfway round, with 28 walls and 3 castles a side', () => {
    useBoard('big');
    const b = newBoard();
    expect([W, H, b.cells.length]).toEqual([72, 48, 3456]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) expect(b.cells[at(x, y)]).toBe(b.cells[at(W - 1 - x, H - 1 - y)]);
    expect(b.cells.filter(c => c === Cell.WALL).length).toBe(56);
    expect(b.castles.map(c => [c.side, c.home]).sort().join(' ')).toBe('0,false 0,false 0,true 1,false 1,false 1,true');
  });

  it('has a river 4 wide that bends without a gap, and equal land on both banks', () => {
    useBoard('big');
    const b = newBoard(), land = [0, 0];
    for (let y = 0; y < H; y++) {
      const [first, last] = riverAt(y);
      expect(last - first).toBe(3);
      if (y > 0) expect(Math.abs(first - riverAt(y - 1)[0])).toBeLessThan(2);
      for (let x = 0; x < W; x++) {
        const wet = x >= first && x <= last;
        expect(b.cells[at(x, y)] === Cell.WATER).toBe(wet);
        if (!wet) land[sideOf(x, y)]++;
      }
    }
    expect(land[0]).toBe(land[1]);
    expect(new Set(Array.from({ length: H }, (_, y) => riverAt(y)[0])).size).toBeGreaterThan(4);
  });

  it('puts the other castles further from home than the small one does', () => {
    const nearest = (name: BoardName) => {
      useBoard(name);
      const mine = newBoard().castles.filter(c => c.side === 0), home = mine.find(c => c.home)!;
      return Math.min(...mine.filter(c => !c.home).map(c => Math.hypot(c.x - home.x, c.y - home.y)));
    };
    expect(nearest('small')).toBeLessThan(9);
    expect(nearest('big')).toBeGreaterThan(17);
  });

  it('takes 8 walls to close a castle, because corners may be left open', () => {
    useBoard('big');
    const b = newBoard(), c = b.castles.find(k => !k.home && k.side === 0)!;
    expect(ring(b, c.x, c.y, false)).toBe(8);
    expect(isWalledIn(outside(b, config.cornersCountAsClosed), c.x, c.y)).toBe(true);
  });

  it('grows small forests on both sides, clear of castles, walls and water, and new ones each match', () => {
    useBoard('big');
    const b = newBoard();
    for (let seed = 1; seed <= 40; seed++) {
      const trees = plantTrees(b, seed);
      for (const side of [0, 1]) expect(trees.filter(t => sideOf(t.x, t.y) === side).length).toBeGreaterThan(30);
      expect(new Set(trees.map(t => at(t.x, t.y))).size).toBe(trees.length);
      for (const t of trees) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (inBoard(t.x + dx, t.y + dy)) expect(b.cells[at(t.x + dx, t.y + dy)]).toBe(Cell.LAND);
      }
      for (const c of b.castles) expect(trees.some(t => (t.x === c.x || t.x === c.x + 1) && t.y > c.y && t.y < c.y + 8)).toBe(false); // the path to the gate
    }
    expect(plantTrees(b, 5)).toEqual(plantTrees(b, 5));
    expect(plantTrees(b, 5)).not.toEqual(plantTrees(b, 6));
  });
});

describe.each(both)('on the %s board', name => {
  const rules = config;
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

  it('aims reach both edges of the other bank in every row, and never the river', () => {
    useBoard(name);
    const m = newMatch(rules, 1);
    until(m, 'battle');
    for (let y = 0; y < H; y++) for (const end of [0, 1] as const) {
      m.timeLeft = 5;
      for (const p of m.players) Object.assign(p, { aimX: end ? W - 1 : 0.5, aimY: y + 0.5 });
      update(m, [idle, idle], rules, STEP);
      expect(m.players.map(p => Math.floor(p.aimX))).toEqual([landOf(1, y)[end], landOf(0, y)[end]]);
    }
  });

  it('the cannon marker and every piece slide along the bank and never cross it', () => {
    useBoard(name);
    const m = newMatch(rules, 1);
    const dry = (side: 0 | 1, cells: (readonly [number, number])[]) => cells.every(([x, y]) => y >= 0 && y < H && x >= landOf(side, y)[0] && x <= landOf(side, y)[1]);
    /** Leans on the river while going down, then up, the whole way. */
    const lean = (check: () => void) => {
      for (const dy of [1, -1]) for (let i = 0; i < H + 25; i++) {
        update(m, [{ ...idle, dx: 1, dy: i > 24 ? dy : 0 }, { ...idle, dx: -1, dy: i > 24 ? dy : 0 }], rules, STEP);
        check();
      }
    };
    m.timeLeft = 99;
    lean(() => { for (const p of m.players) expect(dry(p.side, [[p.x, p.y], [p.x + 1, p.y], [p.x, p.y + 1], [p.x + 1, p.y + 1]])).toBe(true); });
    PIECES.forEach((_, shape) => {
      for (let turn = 0; turn < 4; turn++) {
        m.stackedPieces = [shape];
        startRebuild(m, rules);
        m.timeLeft = 99;
        update(m, [0, 1].map(() => idle) as [Intent, Intent], rules, STEP);
        for (const p of m.players) p.turn = turn;
        lean(() => { for (const p of m.players) expect(dry(p.side, heldCells(m, p.side)!)).toBe(true); });
      }
    });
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
      for (let y = 0; y < H; y++) for (let x = riverAt(y)[0]; x <= riverAt(y)[1]; x++) expect(m.board.cells[at(x, y)]).toBe(Cell.WATER);
      expect(m.board.cells.filter(c => c === Cell.CASTLE).length).toBe(24);
      expect(m.board.cells.filter(c => c === Cell.CANNON).length).toBe(m.board.cannons.length * 4);
    }
  }, 30_000); // about 1.5 seconds, but a busy machine once took over the usual 5
});
