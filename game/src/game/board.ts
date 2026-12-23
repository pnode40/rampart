// The board. Its grid is the only truth: the rules change it and the view draws it.

export const W = 38;
export const H = 22;

/** 0 is the left (blue) side, 1 the right (red) side. */
export type Side = 0 | 1;

export const Cell = { LAND: 0, WATER: 1, WALL: 2, CASTLE: 3, CANNON: 4 } as const;

/** Castles and cannons both fill 2 x 2 squares; x and y are the top left one. */
export interface Castle { x: number; y: number; side: Side; home: boolean }
export interface Cannon {
  x: number;
  y: number;
  side: Side;
  /** False while it sits out: it was not walled in when the round started. */
  active: boolean;
  /** Seconds until it can fire again. */
  reload: number;
}

export interface Board {
  cells: Uint8Array;
  castles: Castle[];
  /** In the order they were placed. */
  cannons: Cannon[];
  /** How often each square of ground was hit since the last battle started. */
  hits: Uint8Array;
  /** 1 where the ground burns. Nothing can be built there. */
  burning: Uint8Array;
}

// H home castle, c other castle, # starting wall, ~ river, . land (docs/first-version-design.md)
const MAP = `
.................~~~~.................
.................~~~~.................
.................~~~~.................
...cc............~~~~............cc...
...cc............~~~~............cc...
.................~~~~.................
.................~~~~.................
.....########....~~~~....########.....
.....#......#....~~~~....#......#.....
.....#......#....~~~~....#......#.....
.....#..HH..#....~~~~....#..HH..#.....
.....#..HH..#....~~~~....#..HH..#.....
.....#......#....~~~~....#......#.....
.....#......#....~~~~....#......#.....
.....########....~~~~....########.....
.................~~~~.................
.................~~~~.................
............cc...~~~~...cc............
............cc...~~~~...cc............
.................~~~~.................
.................~~~~.................
.................~~~~.................
`.trim().split('\n');

export const at = (x: number, y: number): number => y * W + x;
export const inBoard = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H;
export const sideOf = (x: number): Side => (x < W / 2 ? 0 : 1);

export function newBoard(): Board {
  const board: Board = { cells: new Uint8Array(W * H), castles: [], cannons: [], hits: new Uint8Array(W * H), burning: new Uint8Array(W * H) };
  MAP.forEach((row, y) => [...row].forEach((mark, x) => {
    const castle = mark === 'H' || mark === 'c';
    board.cells[at(x, y)] = castle ? Cell.CASTLE : mark === '#' ? Cell.WALL : mark === '~' ? Cell.WATER : Cell.LAND;
    const topLeft = castle && MAP[y - 1]?.[x] !== mark && row[x - 1] !== mark;
    if (topLeft) board.castles.push({ x, y, side: sideOf(x), home: mark === 'H' });
  }));
  return board;
}

/** Puts every starting wall back. Only until players can rebuild their own (step 3). */
export function repairStartingWalls(board: Board): void {
  MAP.forEach((row, y) => [...row].forEach((mark, x) => {
    if (mark !== '#') return;
    board.cells[at(x, y)] = Cell.WALL;
    board.hits[at(x, y)] = board.burning[at(x, y)] = 0;
  }));
}

const STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const DIAGONAL = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/**
 * Marks with 1 every square that can be reached from the edge of the board. Only walls block the
 * way. When corners count as closed the fill moves in 4 directions; otherwise it also slips
 * diagonally between walls that touch only at a corner.
 */
export function outside(board: Board, cornersClosed: boolean): Uint8Array {
  const out = new Uint8Array(W * H);
  const todo: [number, number][] = [];
  const visit = (x: number, y: number): void => {
    if (!inBoard(x, y) || out[at(x, y)] || board.cells[at(x, y)] === Cell.WALL) return;
    out[at(x, y)] = 1;
    todo.push([x, y]);
  };
  for (let x = 0; x < W; x++) { visit(x, 0); visit(x, H - 1); }
  for (let y = 0; y < H; y++) { visit(0, y); visit(W - 1, y); }
  const ways = cornersClosed ? STRAIGHT : [...STRAIGHT, ...DIAGONAL];
  for (let next = todo.pop(); next; next = todo.pop()) for (const [dx, dy] of ways) visit(next[0] + dx, next[1] + dy);
  return out;
}

/** True when every square of a castle or cannon is out of reach. `out` comes from outside(). */
export function isWalledIn(out: Uint8Array, x: number, y: number): boolean {
  return !out[at(x, y)] && !out[at(x + 1, y)] && !out[at(x, y + 1)] && !out[at(x + 1, y + 1)];
}
