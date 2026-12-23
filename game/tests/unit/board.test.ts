import { describe, expect, it } from 'vitest';
import { Cell, H, W, at, isWalledIn, newBoard, outside } from '../../src/game/board';

const walledCastles = (b = newBoard(), closed = true) => {
  const out = outside(b, closed);
  return b.castles.filter(c => isWalledIn(out, c.x, c.y));
};

describe('the board', () => {
  it('is 38 by 22 and the same for both sides', () => {
    const b = newBoard();
    expect([W, H, b.cells.length]).toEqual([38, 22, 836]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) expect(b.cells[at(x, y)]).toBe(b.cells[at(W - 1 - x, y)]);
  });

  it('gives each side 28 wall squares and 3 castles, one of them home', () => {
    const b = newBoard();
    expect(b.cells.filter(c => c === Cell.WALL).length).toBe(56);
    for (const side of [0, 1]) {
      const mine = b.castles.filter(c => c.side === side);
      expect(mine.length).toBe(3);
      expect(mine.filter(c => c.home).length).toBe(1);
    }
  });
});

describe('walled in', () => {
  it.each([true, false])('starts with only the home castles walled in (corners closed: %s)', closed => {
    const got = walledCastles(newBoard(), closed);
    expect(got.length).toBe(2);
    expect(got.every(c => c.home)).toBe(true);
  });

  it('follows the corner switch when a corner square is missing', () => {
    const b = newBoard();
    b.cells[at(5, 7)] = Cell.LAND;
    expect(walledCastles(b, true).length).toBe(2);
    expect(walledCastles(b, false).map(c => c.side)).toEqual([1]);
  });

  it('leaks through a missing side square', () => {
    const b = newBoard();
    b.cells[at(8, 7)] = Cell.LAND;
    expect(walledCastles(b).map(c => c.side)).toEqual([1]);
  });

  it('does not let a cannon plug a gap', () => {
    const b = newBoard();
    b.cells[at(8, 7)] = Cell.CANNON;
    expect(walledCastles(b).map(c => c.side)).toEqual([1]);
  });
});
