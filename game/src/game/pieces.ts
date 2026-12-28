// The 12 wall pieces and the order they come in. Shapes and odds are the old 2D version's.
import { makeRng } from './rng';

export type Square = readonly [number, number];

/** Squares are counted from the one the piece turns around. The odds say how often it comes. */
export const PIECES: readonly { name: string; cells: readonly Square[]; odds: number }[] = [
  { name: 'MONO1', cells: [[0, 0]], odds: 1 },
  { name: 'DOM2', cells: [[0, 0], [1, 0]], odds: 2 },
  { name: 'I3', cells: [[-1, 0], [0, 0], [1, 0]], odds: 3 },
  { name: 'L3', cells: [[0, -1], [0, 0], [1, 0]], odds: 3 },
  { name: 'I4', cells: [[-1, 0], [0, 0], [1, 0], [2, 0]], odds: 4 },
  { name: 'O4', cells: [[0, 0], [1, 0], [0, 1], [1, 1]], odds: 4 },
  { name: 'T4', cells: [[-1, 0], [0, 0], [1, 0], [0, 1]], odds: 4 },
  { name: 'S4', cells: [[0, 0], [1, 0], [-1, 1], [0, 1]], odds: 4 },
  { name: 'Z4', cells: [[-1, 0], [0, 0], [0, 1], [1, 1]], odds: 4 },
  { name: 'L4', cells: [[-1, 0], [0, 0], [1, 0], [1, 1]], odds: 4 },
  { name: 'J4', cells: [[-1, 0], [0, 0], [1, 0], [-1, 1]], odds: 4 },
  { name: 'PLUS5', cells: [[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1]], odds: 2 },
];

/** The squares of a piece after this many quarter turns clockwise. */
export function pieceCells(shape: number, turn: number): Square[] {
  let cells = [...PIECES[shape].cells];
  for (let t = ((turn % 4) + 4) % 4; t > 0; t--) cells = cells.map(([x, y]) => [0 - y, x]); // 0 - y, so never -0
  return cells;
}

const DEALT = 200; // more than anyone can place in one rebuild

const total = PIECES.reduce((sum, p) => sum + p.odds, 0);
/** A piece at random, by the odds. */
export function randomPiece(random: () => number): number {
  let left = random() * total;
  const found = PIECES.findIndex(p => (left -= p.odds) < 0);
  return found < 0 ? PIECES.length - 1 : found;
}

/** One round's pieces, in order. The same match seed and round always give the same list. */
export function deal(seed: number, round: number): number[] {
  const random = makeRng(seed * 1009 + round);
  return Array.from({ length: DEALT }, () => randomPiece(random));
}
