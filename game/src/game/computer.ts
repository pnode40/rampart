// The computer opponent. It looks at the board and asks for the same moves a player can make, one
// step at a time, so it gets no extra shots, speed or pieces. No browser code.
import { Cell, H, W, at, inBoard, isWalledIn, landOf, outside, type Side } from './board';
import { canPlace, type Intent, type Match, type Rules } from './match';
import { pieceCells } from './pieces';
import { canBuild } from './rebuild';
import { gapsAround } from './repair';
import { makeRng } from './rng';

/** How good it is, from data/config.json. */
export interface ComputerRules {
  /** Seconds for each square it moves a cannon marker or a piece. */
  computerMoveSeconds: number;
  /** Seconds it waits before it moves a new piece. */
  computerThinkSeconds: number;
  /** Seconds between lining up a shot and firing it. */
  computerShotSeconds: number;
  /** How many of its shots land a square off, from 0 to 1. */
  computerMissChance: number;
}

interface Spot { x: number; y: number; turn: number }

/** What the computer remembers from step to step. */
export interface Computer {
  side: Side;
  random: () => number;
  /** Seconds before it does something again. */
  wait: number;
  /** What the plan is for. A new phase or piece needs a new plan. */
  job: string;
  /** Where it is heading. */
  goal: Spot | null;
  /** The plan for a piece while it is being worked out. */
  plan: Generator<void, Spot | null> | null;
  /** The part of the other side's walls it aims at in this battle. */
  focus: Spot | null;
}

export const newComputer = (side: Side, seed: number): Computer => ({ side, random: makeRng(seed), wait: 0, job: '', goal: null, plan: null, focus: null });

const IDLE: Intent = { dx: 0, dy: 0, ax: 0, ay: 0, turn: 0, fire: false };
const TWO_BY_TWO = [[0, 0], [1, 0], [0, 1], [1, 1]] as const;
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** What the computer does in this step. */
export function computerIntent(me: Computer, match: Match, rules: Rules & ComputerRules, dt: number): Intent {
  me.wait -= dt;
  switch (match.phase) {
    case 'cannons': return placeCannon(me, match, rules);
    case 'battle': return fight(me, match, rules, dt);
    case 'regroup': case 'rebuild': return rebuild(me, match, rules);
    default: return IDLE;
  }
}

/** Starts a new plan when the job changed. */
function isNew(me: Computer, job: string, wait: number): boolean {
  if (me.job === job) return false;
  me.job = job;
  me.wait = wait;
  me.goal = null;
  me.plan = null;
  return true;
}

/** One square towards the goal, at the computer's pace. */
function moveTo(me: Computer, x: number, y: number, goal: Spot, rules: ComputerRules): Intent {
  me.wait = rules.computerMoveSeconds;
  return { ...IDLE, dx: Math.sign(goal.x - x), dy: Math.sign(goal.y - y) };
}

function placeCannon(me: Computer, match: Match, rules: Rules & ComputerRules): Intent {
  const p = match.players[me.side];
  if (p.left === 0) return IDLE;
  if (isNew(me, `cannon ${match.round} ${p.left}`, rules.computerThinkSeconds)) me.goal = cannonSpot(me, match, rules);
  if (!me.goal || me.wait > 0) return IDLE;
  return p.x === me.goal.x && p.y === me.goal.y ? { ...IDLE, fire: true } : moveTo(me, p.x, p.y, me.goal, rules);
}

/** The snuggest free spot, so there is room left for more. */
function cannonSpot(me: Computer, match: Match, rules: Rules): Spot | null {
  const out = outside(match.board, rules.cornersCountAsClosed);
  let best: Spot | null = null, most = -1;
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    if (match.board.cells[at(x, y)] !== Cell.LAND || !isWalledIn(out, x, y) || !canPlace(match, me.side, x, y, rules)) continue;
    const touching = TWO_BY_TWO.flatMap(([a, b]) => AROUND.map(([dx, dy]) => [x + a + dx, y + b + dy]))
      .filter(([a, b]) => !inBoard(a, b) || match.board.cells[at(a, b)] !== Cell.LAND).length + me.random() / 2;
    if (touching > most) { most = touching; best = { x, y, turn: 0 }; }
  }
  return best;
}

function fight(me: Computer, match: Match, rules: Rules & ComputerRules, dt: number): Intent {
  const p = match.players[me.side];
  if (!match.board.cannons.some(c => c.side === me.side && c.active)) return IDLE;
  if (isNew(me, `battle ${match.round}`, rules.computerShotSeconds)) me.focus = null;
  me.goal ??= target(me, match, rules);
  if (!me.goal) return IDLE;
  const dx = me.goal.x + 0.5 - p.aimX, dy = me.goal.y + 0.5 - p.aimY;
  const far = Math.hypot(dx, dy), reach = rules.aimSquaresPerSecond * dt;
  if (far > 0.01) {
    me.wait = Math.max(me.wait, rules.computerShotSeconds);
    return { ...IDLE, ax: dx / Math.max(far, reach), ay: dy / Math.max(far, reach) };
  }
  if (me.wait > 0 || !match.board.cannons.some(c => c.side === me.side && c.active && c.reload === 0)) return IDLE;
  me.goal = null;
  return { ...IDLE, fire: true };
}

/** The next wall square to shoot. It keeps to one part of the walls, because one wide hole is the hardest to close. */
function target(me: Computer, match: Match, rules: Rules & ComputerRules): Spot | null {
  const { board } = match, other: Side = me.side === 0 ? 1 : 0;
  const out = outside(board, rules.cornersCountAsClosed);
  const walls: Spot[] = [], holding: Spot[] = [];
  for (let y = 0; y < H; y++) for (let x = landOf(other, y)[0]; x <= landOf(other, y)[1]; x++) {
    if (board.cells[at(x, y)] !== Cell.WALL || match.balls.some(b => b.side === me.side && b.x === x && b.y === y)) continue;
    const spot = { x, y, turn: 0 };
    walls.push(spot);
    if (AROUND.some(([dx, dy]) => inBoard(x + dx, y + dy) && !out[at(x + dx, y + dy)] && board.cells[at(x + dx, y + dy)] !== Cell.WALL)) holding.push(spot);
  }
  if (!walls.length) return null;
  const focus = me.focus ??= pick(me, holding.length ? holding : walls);
  const far = (s: Spot): number => Math.hypot(s.x - focus.x, s.y - focus.y) + me.random();
  const best = walls.map(s => [far(s), s] as const).reduce((a, b) => (b[0] < a[0] ? b : a))[1];
  if (me.random() >= rules.computerMissChance) return best;
  const [dx, dy] = pick(me, AROUND), [min, max] = landOf(other, best.y);
  return { x: Math.min(max, Math.max(min, best.x + dx)), y: dx ? best.y : clampRow(other, best.x, best.y + dy, best.y), turn: 0 };
}

/** A row above or below, unless the river or the edge of the board is there. */
function clampRow(side: Side, x: number, y: number, otherwise: number): number {
  return y >= 0 && y < H && x >= landOf(side, y)[0] && x <= landOf(side, y)[1] ? y : otherwise;
}

const pick = <T>(me: Computer, from: readonly T[]): T => from[Math.floor(me.random() * from.length)];

function rebuild(me: Computer, match: Match, rules: Rules & ComputerRules): Intent {
  const p = match.players[me.side], shape = match.pieces[p.piece];
  if (shape === undefined) return IDLE;
  if (isNew(me, `piece ${match.round} ${p.piece}`, rules.computerThinkSeconds)) me.plan = pieceSpot(me, match, shape, rules);
  if (me.plan) {
    const { done, value } = me.plan.next();
    if (done) { me.goal = value; me.plan = null; }
    return IDLE;
  }
  if (!me.goal || me.wait > 0) return IDLE;
  if (p.turn !== me.goal.turn) {
    me.wait = rules.computerMoveSeconds * 2;
    return { ...IDLE, turn: (me.goal.turn - p.turn + 4) % 4 === 3 ? -1 : 1 };
  }
  if (p.x !== me.goal.x || p.y !== me.goal.y) return moveTo(me, p.x, p.y, me.goal, rules);
  return match.phase === 'rebuild' ? { ...IDLE, fire: true } : IDLE;
}

/** What to wall in next, as places in board.cells, or undefined when nothing can be. Pauses like pieceSpot. */
function* wish(me: Computer, match: Match, rules: Rules): Generator<void, number[] | undefined> {
  const { board } = match, out = outside(board, rules.cornersCountAsClosed);
  const squares = ({ x, y }: { x: number; y: number }): number[] => TWO_BY_TWO.map(([a, b]) => at(x + a, y + b));
  const open = (t: { x: number; y: number; side: Side }): boolean => t.side === me.side && !isWalledIn(out, t.x, t.y);
  /** The one that takes the fewest squares. The first may take a few more. */
  function* easiest(list: number[][], extra: number): Generator<void, number[] | undefined> {
    let best: number[] | undefined, least = Infinity;
    for (const [i, inside] of list.entries()) {
      const gaps = gapsAround(board, me.side, inside, rules.cornersCountAsClosed);
      const cost = gaps ? gaps.length - (i === 0 ? extra : 0) : Infinity;
      if (cost < least) { least = cost; best = inside; }
      yield;
    }
    return best;
  }
  const castles = board.castles.filter(open).sort((a, b) => +b.home - +a.home);
  const mine = board.castles.filter(c => c.side === me.side);
  if (castles.length === mine.length) return yield* easiest(castles.map(squares), castles[0]?.home ? 3 : 0); // home earns more cannons
  const cannons = board.cannons.filter(open).flatMap(squares); // all in one go, because they usually stand together
  const rest = yield* easiest([...castles.map(squares), ...(cannons.length ? [cannons] : [])], 0);
  if (rest) return rest;
  // Everything is safe, so claim more land for cannons: two squares further out all round.
  const land = [...out.keys()].filter(i => !out[i] && landOf(me.side, Math.floor(i / W))[0] <= i % W && i % W <= landOf(me.side, Math.floor(i / W))[1]);
  const wider = new Set<number>();
  for (const i of land) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const x = (i % W) + dx, y = Math.floor(i / W) + dy;
    if (inBoard(x, y) && board.cells[at(x, y)] !== Cell.WATER) wider.add(at(x, y));
  }
  return [...wider];
}

const TRIED = 6; // how many spots it thinks through for each piece

/**
 * Where the piece helps most, or somewhere out of the way when it does not help. It pauses after every
 * few milliseconds of work and goes on in the next step, so the picture never stutters.
 */
function* pieceSpot(me: Computer, match: Match, shape: number, rules: Rules): Generator<void, Spot | null> {
  const { board } = match, p = match.players[me.side];
  const inside = yield* wish(me, match, rules);
  if (!inside) return null;
  const gaps = gapsAround(board, me.side, inside, rules.cornersCountAsClosed);
  if (!gaps?.length) return null; // nothing left to do
  yield;
  const wanted = new Set(gaps), found = new Map<string, { spot: Spot; cells: number[]; fills: number }>();
  for (let turn = 0; turn < 4; turn++) {
    const cells = pieceCells(shape, turn);
    for (const gap of gaps) for (const [a, b] of cells) {
      const x = (gap % W) - a, y = Math.floor(gap / W) - b, all = cells.map(([c, d]) => [x + c, y + d] as const);
      if (!canBuild(board, me.side, all)) continue;
      const places = all.map(([c, d]) => at(c, d)), key = [...places].sort((m, n) => m - n).join();
      if (!found.has(key)) found.set(key, { spot: { x, y, turn }, cells: places, fills: places.filter(i => wanted.has(i)).length });
    }
  }
  const out = outside(board, rules.cornersCountAsClosed);
  let best: Spot | null = null, least = gaps.length;
  for (const { spot, cells } of [...found.values()].sort((a, b) => b.fills - a.fills).slice(0, TRIED)) {
    for (const i of cells) board.cells[i] = Cell.WALL; // try it, then take it back
    const left = gapsAround(board, me.side, inside, rules.cornersCountAsClosed)?.length ?? Infinity;
    for (const i of cells) board.cells[i] = Cell.LAND;
    const cost = left + cells.filter(i => !out[i]).length * 0.1; // walls inside take room from cannons
    if (cost < least) { least = cost; best = spot; }
    yield;
  }
  return best ?? outOfTheWay(me, match, shape, wanted, out, p);
}

/** The nearest spot that is outside the walls and not next to a gap. Any spot will do when there is none. */
function outOfTheWay(me: Computer, match: Match, shape: number, gaps: Set<number>, out: Uint8Array, near: { x: number; y: number }): Spot | null {
  let best: Spot | null = null, least = Infinity;
  for (let turn = 0; turn < 4; turn++) {
    const cells = pieceCells(shape, turn);
    for (let y = -2; y < H + 2; y++) for (let x = -2; x < W + 2; x++) {
      const all = cells.map(([a, b]) => [x + a, y + b] as const);
      if (!canBuild(match.board, me.side, all)) continue;
      const crowds = all.some(([a, b]) => !out[at(a, b)] || [-1, 0, 1].some(dy => [-1, 0, 1].some(dx => inBoard(a + dx, b + dy) && gaps.has(at(a + dx, b + dy)))));
      const cost = Math.hypot(x - near.x, y - near.y) + turn * 0.1 + (crowds ? 1000 : 0);
      if (cost < least) { least = cost; best = { x, y, turn }; }
    }
  }
  return best;
}
