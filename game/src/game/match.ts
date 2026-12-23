// The match: whose cannons go where, and when the phase ends. No browser code, so it can be tested.
import { Cell, H, W, at, isWalledIn, newBoard, outside, sideOf, type Board, type Side } from './board';

/** One rule step in seconds. The rules always run in equal steps, never by the frame. */
export const STEP = 1 / 60;

/** The numbers the rules read, from data/config.json. */
export interface Rules {
  cornersCountAsClosed: boolean;
  cannonSeconds: number;
  cannonsForHomeCastle: number;
  cannonsForOtherCastle: number;
}

/** What one side asks for in one step. dx and dy are -1, 0 or 1 square. */
export interface Intent { dx: number; dy: number; fire: boolean }

export interface Player {
  side: Side;
  /** The top left square of the 2 x 2 marker. */
  x: number;
  y: number;
  /** Cannons still to place this round. */
  left: number;
}

export interface Match {
  board: Board;
  phase: 'cannons' | 'check';
  round: number;
  timeLeft: number;
  players: [Player, Player];
  /** What happened in the last step, for sound and effects. */
  events: ({ kind: 'placed' | 'refused'; side: Side } | { kind: 'phaseEnd' })[];
}

const START = { x: 6, y: 8 };

export function newMatch(rules: Rules): Match {
  const match: Match = {
    board: newBoard(), phase: 'cannons', round: 0, timeLeft: 0, events: [],
    players: [{ side: 0, ...START, left: 0 }, { side: 1, x: W - 2 - START.x, y: START.y, left: 0 }],
  };
  nextRound(match, rules);
  return match;
}

/** Starts a round clean: the timer, the cannons to place and the last step's events. */
export function nextRound(match: Match, rules: Rules): void {
  match.round++;
  match.phase = 'cannons';
  match.timeLeft = rules.cannonSeconds;
  match.events = [];
  const out = outside(match.board, rules.cornersCountAsClosed);
  for (const p of match.players) {
    p.left = match.board.castles
      .filter(c => c.side === p.side && isWalledIn(out, c.x, c.y))
      .reduce((sum, c) => sum + (c.home ? rules.cannonsForHomeCastle : rules.cannonsForOtherCastle), 0);
  }
}

function fits(board: Board, out: Uint8Array, side: Side, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x > W - 2 || y > H - 2 || sideOf(x) !== side || sideOf(x + 1) !== side) return false;
  const empty = [at(x, y), at(x + 1, y), at(x, y + 1), at(x + 1, y + 1)].every(i => board.cells[i] === Cell.LAND);
  return empty && isWalledIn(out, x, y);
}

/** True when a cannon can go here: four empty land squares inside this side's closed walls. */
export function canPlace(match: Match, side: Side, x: number, y: number, rules: Rules): boolean {
  return fits(match.board, outside(match.board, rules.cornersCountAsClosed), side, x, y);
}

/** True when this side has at least one spot left for a cannon. */
export function hasRoom(match: Match, side: Side, rules: Rules): boolean {
  const out = outside(match.board, rules.cornersCountAsClosed);
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) if (fits(match.board, out, side, x, y)) return true;
  return false;
}

/** One step of the cannon phase. */
export function update(match: Match, intents: readonly [Intent, Intent], rules: Rules, dt: number): void {
  match.events = [];
  if (match.phase !== 'cannons') return;
  for (const p of match.players) {
    const { dx, dy, fire } = intents[p.side];
    const [min, max] = p.side === 0 ? [0, 15] : [21, W - 2]; // the river is 17 to 20
    p.x = Math.min(max, Math.max(min, p.x + dx));
    p.y = Math.min(H - 2, Math.max(0, p.y + dy));
    if (!fire || p.left === 0) continue;
    if (!canPlace(match, p.side, p.x, p.y, rules)) { match.events.push({ kind: 'refused', side: p.side }); continue; }
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) match.board.cells[at(p.x + a, p.y + b)] = Cell.CANNON;
    match.board.cannons.push({ x: p.x, y: p.y, side: p.side });
    p.left--;
    match.events.push({ kind: 'placed', side: p.side });
  }
  match.timeLeft = Math.max(0, match.timeLeft - dt);
  if (match.timeLeft < 1e-9) match.timeLeft = 0; // sixtieths do not add up to exactly 10
  const done = match.players.every(p => p.left === 0 || !hasRoom(match, p.side, rules));
  if (match.timeLeft === 0 || done) { match.phase = 'check'; match.events.push({ kind: 'phaseEnd' }); }
}
