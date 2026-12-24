import { describe, expect, it } from 'vitest';
import rules from '../../data/config.json';
import { Cell, H, W, at, sideOf } from '../../src/game/board';
import { STEP, newMatch, update, type Intent, type Match } from '../../src/game/match';
import { PIECES, deal, pieceCells } from '../../src/game/pieces';
import { canBuild, heldCells, startRebuild } from '../../src/game/rebuild';

const idle: Intent = { dx: 0, dy: 0, ax: 0, ay: 0, turn: 0, fire: false };
const fire: Intent = { ...idle, fire: true };
const step = (m: Match, left = idle, right = idle) => update(m, [left, right], rules, STEP);
const shape = (name: string) => PIECES.findIndex(p => p.name === name);
/** A match at the first moment of rebuilding, with these pieces to place. */
function rebuild(...names: string[]): Match {
  const m = newMatch(rules, 1);
  if (names.length) m.stackedPieces = names.map(shape);
  startRebuild(m, rules);
  while (m.phase === 'regroup') step(m);
  expect([m.phase, m.timeLeft]).toEqual(['rebuild', rules.rebuildSeconds]);
  return m;
}
const hold = (m: Match, x: number, y: number) => { m.players[0].x = x; m.players[0].y = y; };
const wallsAt = (m: Match, squares: number[][]) => squares.every(([x, y]) => m.board.cells[at(x, y)] === Cell.WALL);

describe('the pieces', () => {
  it('are 12 different shapes of 1 to 5 squares', () => {
    expect(PIECES.length).toBe(12);
    for (const p of PIECES) expect(p.cells.length).toBeGreaterThanOrEqual(1);
    expect(Math.max(...PIECES.map(p => p.cells.length))).toBe(5);
    const look = (i: number) => [0, 1, 2, 3].map(t => {
      const c = pieceCells(i, t), x0 = Math.min(...c.map(a => a[0])), y0 = Math.min(...c.map(a => a[1]));
      return c.map(([x, y]) => `${x - x0},${y - y0}`).sort().join(' ');
    }).sort()[0];
    expect(new Set(PIECES.map((_, i) => look(i))).size).toBe(12);
  });

  it('turn clockwise, and 4 turns bring every piece back', () => {
    expect(pieceCells(shape('L3'), 0)).toEqual([[0, -1], [0, 0], [1, 0]]);
    expect(pieceCells(shape('L3'), 1)).toEqual([[1, 0], [0, 0], [0, 1]]);
    PIECES.forEach((p, i) => expect(pieceCells(i, 4)).toEqual(p.cells));
    PIECES.forEach((_, i) => expect(pieceCells(i, -1)).toEqual(pieceCells(i, 3)));
  });

  it('are dealt the same for the same seed, differ by round, and all turn up', () => {
    expect(deal(5, 1)).toEqual(deal(5, 1));
    expect(deal(5, 1)).not.toEqual(deal(5, 2));
    expect(new Set(deal(5, 1)).size).toBe(12);
  });
});

describe('building', () => {
  it('gives both sides the same pieces in the same order', () => {
    const m = rebuild();
    const [a, b] = m.players;
    expect([a.piece, b.piece]).toEqual([0, 0]);
    hold(m, 2, 18);
    step(m, fire);
    expect([a.piece, b.piece]).toEqual([1, 0]);
    expect(m.pieces[0]).toBe(deal(1, 1)[0]);
  });

  it('puts down every shape in every turn, exactly where it is held', () => {
    PIECES.forEach((p, i) => {
      for (let turn = 0; turn < 4; turn++) {
        const m = rebuild(p.name, 'MONO1');
        for (let t = 0; t < turn; t++) step(m, { ...idle, turn: 1 });
        hold(m, 3, 17);
        const before = m.board.cells.filter(c => c === Cell.WALL).length;
        step(m, fire);
        expect(wallsAt(m, pieceCells(i, turn).map(([x, y]) => [x + 3, y + 17]))).toBe(true);
        expect(m.board.cells.filter(c => c === Cell.WALL).length).toBe(before + p.cells.length);
      }
    });
  });

  it.each([['a wall', 5, 9], ['a castle', 8, 10], ['fire', 2, 18]])('is refused on %s, and keeps the piece', (_, x, y) => {
    const m = rebuild('DOM2', 'MONO1');
    m.board.burning[at(2, 18)] = 1;
    hold(m, x, y);
    expect(canBuild(m.board, 0, heldCells(m, 0)!)).toBe(false);
    const before = [...m.board.cells];
    step(m, fire);
    expect([...m.board.cells]).toEqual(before);
    expect(m.players[0].piece).toBe(0);
    expect(m.events).toEqual([{ kind: 'refused', side: 0 }]);
  });

  it('can move and turn but not place while getting ready', () => {
    const m = newMatch(rules, 1);
    m.stackedPieces = [shape('MONO1')];
    startRebuild(m, rules);
    const x = m.players[0].x;
    step(m, { ...fire, dx: -1, turn: 1 });
    expect([m.players[0].x, m.players[0].turn, m.players[0].piece]).toEqual([x - 1, 1, 0]);
  });

  it('never sticks out over the river or the edge, also when turned there', () => {
    const m = rebuild('I4', 'MONO1');
    const inside = () => m.players.every(p => heldCells(m, p.side)!.every(([x, y]) => y >= 0 && y < H && x >= 0 && x < W
      && sideOf(x, y) === p.side && (x < 17 || x > 20)));
    for (const [dx, dy] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      for (let i = 0; i < 40; i++) { step(m, { ...idle, dx, dy }, { ...idle, dx, dy }); expect(inside()).toBe(true); }
      for (let t = 0; t < 5; t++) { step(m, { ...idle, turn: 1 }, { ...idle, turn: -1 }); expect(inside()).toBe(true); }
    }
  });

  it('says when a castle becomes safe', () => {
    const m = rebuild('MONO1', 'MONO1');
    m.board.cells[at(12, 10)] = Cell.LAND;
    hold(m, 12, 10);
    step(m, fire);
    expect(m.events.map(e => e.kind)).toEqual(['built', 'safe']);
    hold(m, 1, 20);
    step(m, fire);
    expect(m.events.map(e => e.kind)).toEqual(['built']);
  });
});

describe('a piece that fits nowhere', () => {
  /** Fills the left land except for these squares. */
  function fill(m: Match, free: number[][]) {
    for (let y = 0; y < H; y++) for (let x = 0; x < 17; x++) {
      if (m.board.cells[at(x, y)] === Cell.LAND && !free.some(([a, b]) => a === x && b === y)) m.board.cells[at(x, y)] = Cell.WALL;
    }
  }

  it('is swapped for the next one that fits, in any turn', () => {
    const m = newMatch(rules, 1);
    fill(m, [[0, 0], [0, 1], [0, 2]]);
    m.stackedPieces = ['O4', 'PLUS5', 'I3', 'MONO1'].map(shape);
    startRebuild(m, rules);
    expect(m.players.map(p => p.piece)).toEqual([2, 0]);
  });

  it('leaves a full side with no piece, and the other side plays on', () => {
    const m = newMatch(rules, 1);
    fill(m, []);
    startRebuild(m, rules);
    while (m.phase === 'regroup') step(m);
    expect(heldCells(m, 0)).toBe(null);
    step(m, { ...fire, dx: 1, turn: 1 });
    expect(m.phase).toBe('rebuild');
    expect(heldCells(m, 1)).not.toBe(null);
  });
});

it('ends after 25 seconds', () => {
  const m = rebuild();
  for (let i = 0; i < 25 * 60 - 1; i++) step(m);
  expect(m.phase).toBe('rebuild');
  step(m);
  expect(m.phase).toBe('check');
});
