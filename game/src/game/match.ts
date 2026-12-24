// The match: its rounds and phases, placing cannons, and who wins. The battle is in battle.ts, the
// rebuild in rebuild.ts. No browser code, so it can be tested.
import { startBattle, updateBattle } from './battle';
import { updateRebuild } from './rebuild';
import { Cell, H, HOME, W, at, isWalledIn, landOf, newBoard, outside, sideOf, type Board, type BoardName, type Side } from './board';

/** One rule step in seconds. The rules always run in equal steps, never by the frame. */
export const STEP = 1 / 60;

/** The numbers the rules read, from data/config.json. */
export interface Rules {
  cornersCountAsClosed: boolean;
  cannonSeconds: number;
  cannonsForHomeCastle: number;
  cannonsForOtherCastle: number;
  readySeconds: number;
  battleSeconds: number;
  reloadSeconds: number;
  /** A ball flies this long, plus a bit for each square of distance. */
  ballSeconds: number;
  ballSecondsPerSquare: number;
  hitsToFire: number;
  aimSquaresPerSecond: number;
  rebuildSeconds: number;
  checkSeconds: number;
  /** After this many rounds the side with the most castles wins. */
  rounds: number;
}

/**
 * What one side asks for in one step. dx and dy move the cannon marker or the wall piece by -1, 0 or
 * 1 square, and turn turns the piece: 1 is clockwise.
 * ax and ay push the battle aim, together at most 1 long.
 */
export interface Intent { dx: number; dy: number; ax: number; ay: number; turn: -1 | 0 | 1; fire: boolean }

export interface Player {
  side: Side;
  /** The top left square of the 2 x 2 cannon marker, or the square the held wall piece turns around. */
  x: number;
  y: number;
  /** Cannons still to place this round. None when there is no room. */
  left: number;
  /** Where this side aims, on the other side's land. Whole numbers are the edges of squares. */
  aimX: number;
  aimY: number;
  /** Walls this side broke in the last battle. */
  broken: number;
  /** Which of the round's pieces this side is holding, and its quarter turns. */
  piece: number;
  turn: number;
}

export interface Ball {
  side: Side;
  /** The middle of the cannon that fired it. */
  fromX: number;
  fromY: number;
  /** The square it lands on. */
  x: number;
  y: number;
  /** Seconds in the air so far, and in all. */
  time: number;
  flight: number;
}

export type MatchEvent =
  | { kind: 'placed' | 'refused' | 'turned' | 'built' | 'safe'; side: Side }
  /** Cannon is its place in board.cannons. */
  | { kind: 'fired'; side: Side; cannon: number }
  /** A ball landed: it broke a wall, hit the ground, lit a fire, or bounced off a castle or cannon. */
  | { kind: 'wallHit' | 'groundHit' | 'ignite' | 'bounce'; side: Side; x: number; y: number }
  | { kind: 'ready' | 'battle' | 'regroup' | 'rebuild' | 'check' | 'over' };

/** How a round ended. Winner is null while the match goes on. */
export interface Result {
  /** Castles walled in, and walled-in squares, for each side. */
  safe: [number, number];
  land: [number, number];
  winner: Side | 'draw' | null;
  /** Lost: no castle walled in. The others decide a match that lasted every round. */
  by: 'lost' | 'castles' | 'land' | 'tie' | null;
}

export interface Match {
  board: Board;
  /** Ready comes before the battle and regroup before the rebuild: a moment to look, with no shooting or building. */
  phase: 'cannons' | 'ready' | 'battle' | 'regroup' | 'rebuild' | 'check' | 'over';
  round: number;
  timeLeft: number;
  players: [Player, Player];
  /** What happened in the last step, for sound and effects. */
  events: MatchEvent[];
  balls: Ball[];
  /** Decides the pieces. */
  seed: number;
  /** This round's wall pieces, the same for both sides, as places in PIECES. */
  pieces: number[];
  /** For tests: these pieces instead of dealt ones. */
  stackedPieces?: number[];
  /** Set by the check after a rebuild. */
  result: Result | null;
}

/** The rules for a board: the big one has its own corner rule. */
export function rulesFor<T extends Rules & { bigBoardCornersCountAsClosed: boolean }>(config: T, board: BoardName): T {
  return board === 'big' ? { ...config, cornersCountAsClosed: config.bigBoardCornersCountAsClosed } : config;
}

/** Where the cannon marker starts: the top left corner inside the home walls, mirrored on the right. */
const start = (side: Side): { x: number; y: number } => ({ x: side === 0 ? HOME.x - 2 : W - HOME.x, y: HOME.y - 2 });

export function newMatch(rules: Rules, seed: number): Match {
  const match: Match = {
    board: newBoard(), phase: 'cannons', round: 0, timeLeft: 0, events: [], balls: [], seed, pieces: [], result: null,
    players: [
      { side: 0, ...start(0), left: 0, aimX: 0, aimY: 0, broken: 0, piece: 0, turn: 0 },
      { side: 1, ...start(1), left: 0, aimX: 0, aimY: 0, broken: 0, piece: 0, turn: 0 },
    ],
  };
  nextRound(match, rules);
  return match;
}

/**
 * Starts a round clean: the timer, balls, cannons to place and last step's events. Fires and partial
 * hits stay until the next battle. This is also when cannons that are not walled in are left out.
 */
export function nextRound(match: Match, rules: Rules): void {
  match.round++;
  match.phase = 'cannons';
  match.timeLeft = rules.cannonSeconds;
  match.events = [];
  match.balls = [];
  match.result = null;
  const out = outside(match.board, rules.cornersCountAsClosed);
  for (const c of match.board.cannons) c.active = isWalledIn(out, c.x, c.y);
  for (const p of match.players) {
    p.left = match.board.castles
      .filter(c => c.side === p.side && isWalledIn(out, c.x, c.y))
      .reduce((sum, c) => sum + (c.home ? rules.cannonsForHomeCastle : rules.cannonsForOtherCastle), 0);
    if (!hasRoom(match, p.side, rules)) p.left = 0;
    startMarker(match.board, out, p);
  }
}

/** Puts the cannon marker on the free spot nearest its usual start. */
function startMarker(board: Board, out: Uint8Array, p: Player): void {
  const { x: x0, y: y0 } = start(p.side);
  p.x = x0;
  p.y = y0;
  let best = Infinity;
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const far = Math.hypot(x - x0, y - y0);
    if (far < best && fits(board, out, p.side, x, y)) { best = far; p.x = x; p.y = y; }
  }
}

/** Ends the rebuild: counts what is walled in and decides whether the match is over. */
export function checkRound(match: Match, rules: Rules): void {
  const { board } = match, out = outside(board, rules.cornersCountAsClosed);
  const safe: [number, number] = [0, 0], land: [number, number] = [0, 0];
  for (const c of board.castles) if (isWalledIn(out, c.x, c.y)) safe[c.side]++;
  board.cells.forEach((cell, i) => { if (!out[i] && cell !== Cell.WALL) land[sideOf(i % W, Math.floor(i / W))]++; });
  const most = ([a, b]: [number, number]): Side => (a > b ? 0 : 1);
  let winner: Result['winner'] = null, by: Result['by'] = null;
  if (safe[0] === 0 || safe[1] === 0) { by = 'lost'; winner = safe[0] === safe[1] ? 'draw' : most(safe); }
  else if (match.round >= rules.rounds) {
    if (safe[0] !== safe[1]) { by = 'castles'; winner = most(safe); }
    else if (land[0] !== land[1]) { by = 'land'; winner = most(land); }
    else { by = 'tie'; winner = 'draw'; }
  }
  match.result = { safe, land, winner, by };
  match.phase = 'check';
  match.timeLeft = rules.checkSeconds;
  match.events.push({ kind: 'check' });
}

function fits(board: Board, out: Uint8Array, side: Side, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x > W - 2 || y > H - 2) return false;
  if ([y, y + 1].some(row => sideOf(x, row) !== side || sideOf(x + 1, row) !== side)) return false;
  const empty = [at(x, y), at(x + 1, y), at(x, y + 1), at(x + 1, y + 1)].every(i => board.cells[i] === Cell.LAND && !board.burning[i]);
  return empty && isWalledIn(out, x, y);
}

/** True when a cannon can go here: four empty land squares, none burning, inside this side's closed walls. */
export function canPlace(match: Match, side: Side, x: number, y: number, rules: Rules): boolean {
  return fits(match.board, outside(match.board, rules.cornersCountAsClosed), side, x, y);
}

/** True when this side has at least one spot left for a cannon. */
export function hasRoom(match: Match, side: Side, rules: Rules): boolean {
  const out = outside(match.board, rules.cornersCountAsClosed);
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) if (fits(match.board, out, side, x, y)) return true;
  return false;
}

/** One step of the match. */
export function update(match: Match, intents: readonly [Intent, Intent], rules: Rules, dt: number): void {
  match.events = [];
  switch (match.phase) {
    case 'cannons': updateCannons(match, intents, rules, dt); break;
    case 'ready': case 'battle': updateBattle(match, intents, rules, dt); break;
    case 'regroup': case 'rebuild': updateRebuild(match, intents, rules, dt); break;
    case 'check':
      countDown(match, dt);
      if (match.timeLeft > 0) break;
      if (match.result!.winner === null) nextRound(match, rules);
      else { match.phase = 'over'; match.events.push({ kind: 'over' }); }
      break;
    case 'over': break; // only a new match goes on from here
  }
}

function updateCannons(match: Match, intents: readonly [Intent, Intent], rules: Rules, dt: number): void {
  for (const p of match.players) {
    const { dx, dy, fire } = intents[p.side];
    p.y = Math.min(H - 2, Math.max(0, p.y + dy));
    const [a, b] = [landOf(p.side, p.y), landOf(p.side, p.y + 1)]; // the marker is 2 x 2 squares
    p.x = Math.min(a[1] - 1, b[1] - 1, Math.max(a[0], b[0], p.x + dx));
    if (!fire || p.left === 0) continue;
    if (!canPlace(match, p.side, p.x, p.y, rules)) { match.events.push({ kind: 'refused', side: p.side }); continue; }
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) match.board.cells[at(p.x + a, p.y + b)] = Cell.CANNON;
    match.board.cannons.push({ x: p.x, y: p.y, side: p.side, active: true, reload: 0 });
    p.left = hasRoom(match, p.side, rules) ? p.left - 1 : 0;
    match.events.push({ kind: 'placed', side: p.side });
  }
  countDown(match, dt);
  if (match.timeLeft === 0 || match.players.every(p => p.left === 0)) startBattle(match, rules);
}

/** Runs the timer. Sixtieths do not add up to exactly 10, so a sliver left over counts as 0. */
export function countDown(match: Match, dt: number): void {
  match.timeLeft = match.timeLeft - dt < 1e-6 ? 0 : match.timeLeft - dt;
}
