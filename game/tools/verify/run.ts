// Plays whole matches with nobody at the controls, using only the real rules and the real computer
// opponent. No picture, so a match takes a moment. For checks only: the game never loads this.
import config from '../../data/config.json';
import { isWalledIn, outside, useBoard, type Side } from '../../src/game/board';
import { computerIntent, newComputer } from '../../src/game/computer';
import { STEP, hasRoom, newMatch, update, type Intent, type Match } from '../../src/game/match';
import { Input } from '../../src/input';
import { buttonsFor } from './pad';
import { SHAPES, type ShapeName } from '../../src/game/shapes';

/** How the left side (Blue) plays. The right side (Red) is always the game's own computer, unchanged. */
export const FOES = {
  /** Never misses and fires quickly: stands in for a good player. */
  accurate: { computerMissChance: 0, computerShotSeconds: 0.2 },
  /** The same computer on both sides. */
  normal: {},
} as const;
export type Foe = keyof typeof FOES;

/** What the computer (Red) had at the start of one battle, and what happened in it. */
export interface RoundStat {
  round: number;
  castles: number;
  working: number;
  /** Cannons it owns that are outside its walls, so they cannot fire. */
  shutOut: number;
  roomForMore: boolean;
  /** Balls each side fired, and wall squares each side broke. */
  shots: [number, number];
  broken: [number, number];
}
export interface MatchStat { seed: number; shape: ShapeName; rounds: RoundStat[]; winner: string; by: string; longestFlight: number;
  /** A fingerprint of every square at the end. Two matches that differ anywhere almost never share it. */
  finalBoard: number }

const MOST_STEPS = 60 * 60 * 12; // 12 minutes of play, far longer than 8 rounds
export const fingerprint = (cells: ArrayLike<number>): number => Array.from(cells).reduce((sum, c, i) => (sum * 31 + c * (i + 1)) % 1000003, 7);
const NAMES = ['blue', 'red'];

export function playMatch(foe: Foe, seed: number, shapes: [ShapeName, ShapeName], minds: [number, number], pads = false): MatchStat {
  useBoard('big');
  const match = newMatch(config, seed, shapes), left = newComputer(0, minds[0]), right = newComputer(1, minds[1]);
  const leftRules = { ...config, ...FOES[foe] }, stat: MatchStat = { seed, shape: shapes[1], rounds: [], winner: 'none', by: 'unfinished', longestFlight: 0, finalBoard: 0 };
  // As in the page: Blue's moves go through the game's own controller code.
  const input = new Input(config);
  input.slots = [{ kind: 'pad', index: 0 }, { kind: 'computer' }];
  const asPad = (intent: Intent): Intent => { input.poll([buttonsFor(intent)]); return input.intents(STEP)[0]; };
  let last = '', room = false, now: RoundStat | undefined;
  for (let i = 0; i < MOST_STEPS && match.phase !== 'over'; i++) {
    const blue = computerIntent(left, match, leftRules, STEP);
    update(match, [pads ? asPad(blue) : blue, computerIntent(right, match, config, STEP)], config, STEP);
    for (const e of match.events) {
      if (e.kind === 'fired') { now!.shots[e.side]++; stat.longestFlight = Math.max(stat.longestFlight, match.balls.at(-1)!.flight); }
      if (e.kind === 'wallHit') now!.broken[e.side]++;
    }
    const step = `${match.phase} ${match.round}`;
    if (step === last) continue;
    last = step;
    if (match.phase === 'cannons') room = hasRoom(match, 1, config);
    if (match.phase === 'ready') stat.rounds.push(now = atBattle(match, 1, match.round === 1 || room));
  }
  if (match.result) { stat.winner = match.result.winner === 0 || match.result.winner === 1 ? NAMES[match.result.winner] : 'draw'; stat.by = match.result.by ?? 'unfinished'; }
  stat.finalBoard = fingerprint(match.board.cells);
  return stat;
}

function atBattle({ board, round }: Match, side: Side, roomForMore: boolean): RoundStat {
  const out = outside(board, config.cornersCountAsClosed), mine = board.cannons.filter(c => c.side === side);
  const working = mine.filter(c => c.active).length;
  return { round, castles: board.castles.filter(c => c.side === side && isWalledIn(out, c.x, c.y)).length, working, shutOut: mine.length - working, roomForMore, shots: [0, 0], broken: [0, 0] };
}

/** One match of the repeatable test: match 1, 2, 3... always get the same walls, pieces and shots, so two runs can be compared. */
export function playNumber(foe: Foe, seed: number): MatchStat {
  const shape = SHAPES[seed % SHAPES.length].name;
  return playMatch(foe, seed, [shape, shape], [seed, seed + 99]);
}

/** The match the page plays for this seed when the autopilot is Blue, to check that the page and this file agree. */
export const playLikePage = (foe: Foe, seed: number): MatchStat => playMatch(foe, seed, ['square', SHAPES[seed % SHAPES.length].name], [seed, seed], true);
export const settings = config;
