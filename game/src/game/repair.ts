// The fewest wall squares that still have to be built to close walls around something. The computer
// opponent uses it to decide where to build. No browser code.
import { Cell, H, W, at, inBoard, sideOf, type Board, type Side } from './board';

const STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const ALL = [...STRAIGHT, [1, 1], [-1, -1], [1, -1], [-1, 1]] as const;

let table = new Int32Array(0);
/** The square in each of the 8 directions from every square, or -1 past the edge. Worked out once for each board size. */
function neighbours(): Int32Array {
  if (table.length !== W * H * 8) {
    table = Int32Array.from({ length: W * H * 8 }, (_, k) => {
      const i = k >> 3, [dx, dy] = ALL[k & 7], x = (i % W) + dx, y = Math.floor(i / W) + dy;
      return inBoard(x, y) ? at(x, y) : -1;
    });
  }
  return table;
}

let owners = new Int8Array(0);
/** Whose land every square is on. Worked out once for each board size. */
function owner(): Int8Array {
  if (owners.length !== W * H) owners = Int8Array.from({ length: W * H }, (_, i) => sideOf(i % W, Math.floor(i / W)) ?? -1);
  return owners;
}

/**
 * The missing wall squares around `inside`, as places in board.cells: none when it is closed already, and
 * null when it cannot be closed with `most` squares. When several sets are equally small, this is the
 * one furthest out, which walls in the most land.
 *
 * This is a minimum cut. It keeps finding escape routes from the inside to the river or the edge of
 * the board that share no buildable square; there are exactly as many as squares needed to block them all.
 */
export function gapsAround(board: Board, side: Side, inside: readonly number[], cornersClosed: boolean, most = 30): number[] | null {
  const ways = cornersClosed ? STRAIGHT : ALL, size = W * H;
  const back = (d: number): number => d ^ 1; // each direction sits next to its opposite
  const near = neighbours(), whose = owner();
  const next = (i: number, d: number): number => near[i * 8 + d];
  const own = (i: number): boolean => board.cells[i] !== Cell.WATER && whose[i] === side;
  const wall = (i: number): boolean => board.cells[i] === Cell.WALL;
  const kept = new Set(inside);
  const buildable = (i: number): boolean => board.cells[i] === Cell.LAND && !board.burning[i] && !kept.has(i);
  const exit = new Uint8Array(size); // squares from which a route gets away
  for (let i = 0; i < size; i++) for (let d = 0; d < ways.length && own(i) && !exit[i]; d++) {
    const n = next(i, d);
    if (n < 0 || (!own(n) && !wall(n))) exit[i] = 1;
  }

  // Every square is two points, its way in (i) and its way out (i + size), so a route can use up the square itself.
  const through = new Int16Array(size), flow = new Int16Array(size * ways.length);
  const open = (i: number): boolean => through[i] < (buildable(i) ? 1 : most + 1);
  const from = new Int32Array(size * 2);
  for (let routes = 0; ; routes++) {
    from.fill(-1);
    const todo: number[] = [];
    const visit = (point: number, before: number): void => { if (from[point] === -1) { from[point] = before; todo.push(point); } };
    for (const i of kept) if (!wall(i)) visit(i, -2);
    let end = -1;
    for (let k = 0; k < todo.length && end < 0; k++) {
      const point = todo[k], i = point % size;
      if (point < size) {
        if (open(i)) visit(i + size, point);
        for (let d = 0; d < ways.length; d++) { const n = next(i, d); if (n >= 0 && flow[n * ways.length + back(d)] > 0) visit(n + size, point); }
      } else {
        if (exit[i]) { end = point; break; }
        if (through[i] > 0) visit(i, point);
        for (let d = 0; d < ways.length; d++) { const n = next(i, d); if (n >= 0 && own(n) && !wall(n)) visit(n, point); }
      }
    }
    if (end < 0) break;
    if (routes === most) return null;
    for (let point = end; from[point] !== -2; point = from[point]) {
      const before = from[point], a = before % size, b = point % size;
      if (a === b) through[a] += before < size ? 1 : -1;
      else {
        const [u, v, one] = before >= size ? [a, b, 1] : [b, a, -1];
        flow[u * ways.length + ways.findIndex((_, d) => next(u, d) === v)] += one;
      }
    }
  }

  // Walk back from the exits. The squares where that walk gets stuck are the ones to build on.
  const seen = new Uint8Array(size * 2), todo: number[] = [];
  const mark = (point: number): void => { if (!seen[point]) { seen[point] = 1; todo.push(point); } };
  for (let i = 0; i < size; i++) if (exit[i] && !wall(i)) mark(i + size);
  for (let point = todo.pop(); point !== undefined; point = todo.pop()) {
    const i = point % size;
    if (point >= size) {
      if (open(i)) mark(i);
      for (let d = 0; d < ways.length; d++) if (flow[i * ways.length + d] > 0) mark(next(i, d));
    } else {
      if (through[i] > 0) mark(i + size);
      for (let d = 0; d < ways.length; d++) { const n = next(i, d); if (n >= 0 && own(n) && !wall(n)) mark(n + size); }
    }
  }
  const gaps: number[] = [];
  for (let i = 0; i < size; i++) if (seen[i + size] && !seen[i]) gaps.push(i);
  return gaps;
}
