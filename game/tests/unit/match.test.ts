import { describe, expect, it } from 'vitest';
import rules from '../../data/config.json';
import { Cell, W, at } from '../../src/game/board';
import { STEP, canPlace, hasRoom, newMatch, nextRound, update, type Intent, type Match } from '../../src/game/match';

const idle: Intent = { dx: 0, dy: 0, ax: 0, ay: 0, turn: 0, fire: false };
const fire: Intent = { ...idle, fire: true };
const step = (m: Match, left = idle, right = idle) => update(m, [left, right], rules, STEP);
/** Every spot in the left starting ring, packed so that all 8 fit around the castle. */
const SPOTS = [[6, 8], [8, 8], [10, 8], [6, 10], [10, 10], [6, 12], [8, 12], [10, 12]];
function put(m: Match, x: number, y: number) { m.players[0].x = x; m.players[0].y = y; step(m, fire); }
function wallRing(m: Match, x0: number, y0: number, x1: number, y1: number) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (x === x0 || x === x1 || y === y0 || y === y1) m.board.cells[at(x, y)] = Cell.WALL;
  }
}

describe('cannons earned', () => {
  it('is 2 a side at the start', () => {
    expect(newMatch(rules, 1).players.map(p => p.left)).toEqual([2, 2]);
  });

  it('adds 1 for another castle walled in', () => {
    const m = newMatch(rules, 1);
    wallRing(m, 2, 2, 5, 5);
    nextRound(m, rules);
    expect(m.players.map(p => p.left)).toEqual([3, 2]);
  });

  it('gives a home castle that is not walled in nothing', () => {
    const m = newMatch(rules, 1);
    m.board.cells[at(8, 7)] = Cell.LAND;
    nextRound(m, rules);
    expect(m.players.map(p => p.left)).toEqual([0, 2]);
  });

  it('does not carry unused cannons into the next round', () => {
    const m = newMatch(rules, 1);
    nextRound(m, rules);
    expect([m.round, m.phase, m.players[0].left]).toEqual([2, 'cannons', 2]);
  });
});

describe('placing a cannon', () => {
  it('fills 4 squares, uses one up and remembers it', () => {
    const m = newMatch(rules, 1);
    put(m, 6, 8);
    expect([[6, 8], [7, 8], [6, 9], [7, 9]].map(([x, y]) => m.board.cells[at(x, y)])).toEqual(Array(4).fill(Cell.CANNON));
    expect(m.board.cannons).toEqual([{ x: 6, y: 8, side: 0, active: true, reload: 0 }]);
    expect(m.players[0].left).toBe(1);
    expect(m.events).toEqual([{ kind: 'placed', side: 0 }]);
  });

  it.each([
    ['on the wall', 5, 8], ['on the castle', 7, 10], ['outside the walls', 1, 1], ["inside the other side's walls", 26, 8],
  ])('is refused %s, and costs nothing', (_, x, y) => {
    const m = newMatch(rules, 1);
    expect(canPlace(m, 0, x, y, rules)).toBe(false);
    put(m, x, y);
    expect(m.board.cannons).toEqual([]);
    expect(m.players[0].left).toBe(2);
    expect(m.events).toEqual([{ kind: 'refused', side: 0 }]);
  });

  it('is refused on another cannon', () => {
    const m = newMatch(rules, 1);
    put(m, 6, 8);
    expect(canPlace(m, 0, 7, 9, rules)).toBe(false);
  });

  it('fits exactly 8 in the starting ring', () => {
    const m = newMatch(rules, 1);
    for (const [x, y] of SPOTS) { expect(hasRoom(m, 0, rules)).toBe(true); m.players[0].left = 2; put(m, x, y); }
    expect(m.board.cannons.length).toBe(8);
    expect(hasRoom(m, 0, rules)).toBe(false);
  });
});

describe('the marker', () => {
  it("starts on a free spot and stops at its own side's edges", () => {
    const m = newMatch(rules, 1);
    for (const p of m.players) expect(canPlace(m, p.side, p.x, p.y, rules)).toBe(true);
    for (let i = 0; i < 60; i++) step(m, { ...idle, dx: 1, dy: 1, fire: false }, { ...idle, dx: -1, dy: -1, fire: false });
    expect(m.players.map(p => [p.x, p.y])).toEqual([[15, 20], [21, 0]]);
    for (let i = 0; i < 60; i++) step(m, { ...idle, dx: -1, dy: -1, fire: false }, { ...idle, dx: 1, dy: 1, fire: false });
    expect(m.players.map(p => [p.x, p.y])).toEqual([[0, 0], [W - 2, 20]]);
  });
});

describe('the cannon phase', () => {
  it('ends when the time is up', () => {
    const m = newMatch(rules, 1);
    for (let i = 0; i < 599; i++) step(m);
    expect(m.phase).toBe('cannons');
    step(m);
    expect([m.phase, m.timeLeft]).toEqual(['ready', rules.readySeconds]);
    expect(m.board.cannons).toEqual([]);
  });

  it('ends early only when both sides are done', () => {
    const m = newMatch(rules, 1);
    m.players[0].left = 1;
    put(m, 6, 8);
    expect(m.phase).toBe('cannons');
    m.players[1].left = 1;
    step(m, idle, fire);
    expect(m.phase).toBe('ready');
  });

  it('ends early when neither side has room', () => {
    const m = newMatch(rules, 1);
    for (const [x, y] of SPOTS) for (const left of [x, W - 2 - x]) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      m.board.cells[at(left + a, y + b)] = Cell.CANNON;
    }
    nextRound(m, rules);
    expect(m.players.map(p => p.left)).toEqual([0, 0]);
    step(m);
    expect(m.phase).toBe('ready');
  });

  it('changes nothing once it is over', () => {
    const m = newMatch(rules, 1);
    m.phase = 'over';
    step(m, { ...idle, dx: 1, dy: 0, fire: true });
    expect([m.players[0].x, m.board.cannons.length]).toEqual([6, 0]);
  });
});
