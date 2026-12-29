// The computer opponent. It looks at the board and asks for the same moves a player can make, one
// step at a time, so it gets no extra shots, speed or pieces. No browser code.
import { Cell, H, W, at, inBoard, isWalledIn, landOf, outside, type Side } from './board';
import { canPlace, type Intent, type Match, type Rules } from './match';
import { PIECES, pieceCells, randomPiece } from './pieces';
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
/** The board squares of a castle or a cannon. */
const squaresOf = ({ x, y }: { x: number; y: number }): number[] => TWO_BY_TWO.map(([a, b]) => at(x + a, y + b));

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

/** How many squares it takes to wall in these squares, with nothing built yet. */
function rimOf(squares: ReadonlySet<number>): number {
  const rim = new Set<number>();
  for (const i of squares) for (const [dx, dy] of AROUND) {
    const x = (i % W) + dx, y = Math.floor(i / W) + dy;
    if (inBoard(x, y) && !squares.has(at(x, y))) rim.add(at(x, y));
  }
  return rim.size;
}

/** The squares inside the same walls as this one. */
function yardOf(board: Match['board'], start: number): Set<number> {
  const yard = new Set([start]);
  for (const i of yard) for (const [dx, dy] of AROUND) {
    const x = (i % W) + dx, y = Math.floor(i / W) + dy;
    if (inBoard(x, y) && board.cells[at(x, y)] !== Cell.WALL) yard.add(at(x, y));
  }
  return yard;
}

/**
 * Where the next cannon goes. Walls without a cannon come first, so one bad battle cannot silence them all.
 * After that, the spot that keeps the castle and its cannons in the smallest clump, which is the
 * quickest to wall in again.
 */
function cannonSpot(me: Computer, match: Match, rules: Rules): Spot | null {
  const { board } = match, out = outside(board, rules.cornersCountAsClosed), yards: { squares: Set<number>; clump: Set<number>; armed: boolean }[] = [];
  // A castle with no cannon against it takes only 8 squares to wall in. Keep one like that as a last resort.
  const against = (c: { x: number; y: number }, x: number, y: number): boolean => (Math.abs(c.x - x) === 2 && Math.abs(c.y - y) < 2) || (Math.abs(c.y - y) === 2 && Math.abs(c.x - x) < 2);
  const clear = board.castles.filter(c => c.side === me.side && !board.cannons.some(g => against(c, g.x, g.y)));
  const spoils = (x: number, y: number): boolean => clear.length === 1 && against(clear[0], x, y);
  const armed = board.cannons.some(c => c.side === me.side && c.active);
  let best: Spot | null = null, least = Infinity;
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    if (board.cells[at(x, y)] !== Cell.LAND || !isWalledIn(out, x, y) || !canPlace(match, me.side, x, y, rules)) continue;
    const spoiled = spoils(x, y);
    if (spoiled && armed) continue;
    let yard = yards.find(r => r.squares.has(at(x, y)));
    if (!yard) {
      const squares = yardOf(board, at(x, y)), clump = new Set([...squares].filter(i => board.cells[i] === Cell.CASTLE || board.cells[i] === Cell.CANNON));
      yards.push(yard = { squares, clump, armed: board.cannons.some(c => squares.has(at(c.x, c.y))) });
    }
    const cost = (spoiled ? 5000 : 0) + (yard.armed ? 1000 : 0) + rimOf(new Set([...yard.clump, ...squaresOf({ x, y })])) + me.random() / 2;
    if (cost < least) { least = cost; best = { x, y, turn: 0 }; }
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

const BESIDE = [-1, 0, 1].flatMap(n => [[-2, n], [2, n], [n, -2], [n, 2]] as const).concat([[-2, -2], [2, -2], [-2, 2], [2, 2]]); // where a cannon can stand against a castle
const SLACK = 0.1; // how close to the end of the time a last piece may come, as part of a piece
const DREAMS = 16; // how many times it plays the coming pieces out in its head
const GUN = 0.25; // what a working cannon is worth, when a safe castle is worth 1

/** Something to wall in, as places in board.cells, and how many fewer squares it may as well count for. */
interface Goal { inside: number[]; worth: number }

/** Every piece, in each different way round. */
const WAYS = PIECES.map((_, shape) => [...new Map([0, 1, 2, 3].map(turn => {
  const cells = pieceCells(shape, turn), [x, y] = [Math.min(...cells.map(c => c[0])), Math.min(...cells.map(c => c[1]))];
  return [cells.map(([a, b]) => `${a - x},${b - y}`).sort().join(' '), cells] as const;
})).values()]);

/**
 * How often it closes these gaps with the pieces to come: it plays each list of pieces out in its head, always
 * filling as many squares as it can. `free` marks where a wall can stand.
 */
function chance(gaps: readonly number[], free: Uint8Array, lists: readonly (readonly number[])[], pieces: number): number {
  if (!gaps.length) return 1;
  if (pieces < 1) return 0;
  let closed = 0;
  for (const list of lists) {
    const left = new Set(gaps), used: number[] = [];
    for (let n = 0; n < pieces && left.size; n++) {
      let most = 0, spot: number[] | null = null;
      for (const cells of WAYS[list[n]]) for (const gap of left) for (const [a, b] of cells) {
        const x = (gap % W) - a, y = Math.floor(gap / W) - b;
        let fills = 0;
        for (const [c, d] of cells) {
          if (!inBoard(x + c, y + d) || !free[at(x + c, y + d)]) { fills = 0; break; }
          if (left.has(at(x + c, y + d))) fills++;
        }
        if (fills > most) { most = fills; spot = cells.map(([c, d]) => at(x + c, y + d)); }
      }
      for (const i of spot ?? []) { left.delete(i); free[i] = 0; used.push(i); }
    }
    for (const i of used) free[i] = 1;
    if (!left.size) closed++;
  }
  return closed / lists.length;
}

/** What can be walled in on this side, from what is safe now. */
function goals(me: Computer, match: Match, rules: Rules): { bare: Goal[]; armed: Goal[]; guns: Goal[]; safe: boolean; ready: boolean } {
  const { board } = match, out = outside(board, rules.cornersCountAsClosed), side = me.side;
  const open = (t: { x: number; y: number }): boolean => !isWalledIn(out, t.x, t.y);
  const far = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);
  const free = (x: number, y: number): boolean => TWO_BY_TWO.every(([a, b]) => canBuild(board, side, [[x + a, y + b]]));
  /** True when there is a cannon, or room for one, inside the same walls. */
  const hasGun = (c: { x: number; y: number }): boolean => {
    const yard = yardOf(board, at(c.x, c.y));
    return [...yard].some(i => board.cells[i] === Cell.CANNON || (yard.has(i + 1) && yard.has(i + W) && yard.has(i + W + 1) && free(i % W, Math.floor(i / W))));
  };
  const mine = board.castles.filter(c => c.side === side), castles = mine.filter(open), loose = board.cannons.filter(c => c.side === side && open(c));
  const armed = mine.filter(c => open(c) || !hasGun(c)).flatMap(c => {
    const worth = c.home ? 1 : 0; // home earns more cannons
    const near = loose.filter(g => mine.every(o => far(g, c) <= far(g, o))).sort((a, b) => far(a, c) - far(b, c));
    const room = BESIDE.map(([dx, dy]) => ({ x: c.x + dx, y: c.y + dy })).filter(({ x, y }) => free(x, y));
    return [...near.map((_, n) => ({ inside: [c, ...near.slice(0, n + 1)].flatMap(squaresOf), worth: worth + n })), ...room.map(r => ({ inside: [c, r].flatMap(squaresOf), worth }))];
  });
  return { bare: castles.map(c => ({ inside: squaresOf(c), worth: c.home ? 1 : 0 })), armed, guns: loose.map(g => ({ inside: squaresOf(g), worth: 0 })),
    safe: castles.length < mine.length, ready: mine.some(c => !open(c) && hasGun(c)) };
}

/** The goals that take the fewest squares, best first. Pauses after each one. */
function* easiest(me: Computer, match: Match, list: Goal[], rules: Rules): Generator<void, { goal: Goal; gaps: number[] }[]> {
  const found: { goal: Goal; gaps: number[] }[] = [];
  for (const goal of list) {
    const gaps = gapsAround(match.board, me.side, goal.inside, rules.cornersCountAsClosed);
    if (gaps?.length) found.push({ goal, gaps });
    yield;
  }
  return found.sort((a, b) => a.gaps.length - a.goal.worth - (b.gaps.length - b.goal.worth));
}

/** Everything is safe, so claim more land for cannons: two squares further out all round. */
function moreLand(me: Computer, match: Match, rules: Rules): Goal[] {
  const { board } = match, out = outside(board, rules.cornersCountAsClosed), wider = new Set<number>();
  const land = [...out.keys()].filter(i => !out[i] && landOf(me.side, Math.floor(i / W))[0] <= i % W && i % W <= landOf(me.side, Math.floor(i / W))[1]);
  for (const i of land) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const x = (i % W) + dx, y = Math.floor(i / W) + dy;
    if (inBoard(x, y) && board.cells[at(x, y)] !== Cell.WATER) wider.add(at(x, y));
  }
  return wider.size ? [{ inside: [...wider], worth: 0 }] : [];
}

const STROLL = 5; // squares it carries a piece, on average
const TRIED = 8; // how many spots it thinks through for each piece
const WEIGHED = 4; // how many ways to keep a cannon it weighs up for each spot

/**
 * Where the piece helps most, or somewhere out of the way when it does not help. It pauses after every
 * few milliseconds of work and goes on in the next step, so the picture never stutters.
 */
function* pieceSpot(me: Computer, match: Match, shape: number, rules: Rules & ComputerRules): Generator<void, Spot | null> {
  const { board } = match, p = match.players[me.side], now = goals(me, match, rules), corners = rules.cornersCountAsClosed;
  // Until a castle and a cannon are both safe, it weighs up the two together. After that it goes for whatever is nearest to done.
  const bare = now.safe ? [] : (yield* easiest(me, match, now.bare, rules)).slice(0, 2);
  let armed = now.ready ? [] : (yield* easiest(me, match, now.armed, rules)).slice(0, WEIGHED);
  if (now.ready) armed = (yield* easiest(me, match, [...now.armed, ...now.guns, ...now.bare], rules)).slice(0, 1);
  if (now.ready && !armed.length) armed = yield* easiest(me, match, moreLand(me, match, rules), rules);
  const aims = [...bare, ...armed], each = rules.computerThinkSeconds + STROLL * rules.computerMoveSeconds, next = match.pieces[p.piece + 1];
  const clock = match.phase === 'rebuild' ? match.timeLeft - rules.computerThinkSeconds : rules.rebuildSeconds + match.timeLeft - rules.computerThinkSeconds;
  /** Seconds to carry the piece there. */
  const walk = (s: Spot): number => (Math.max(Math.abs(s.x - p.x), Math.abs(s.y - p.y)) + 2 * Math.min((s.turn - p.turn + 4) % 4, (p.turn - s.turn + 4) % 4) + 1) * rules.computerMoveSeconds;
  if (!aims.length) return null; // nothing left to do
  yield;
  const wanted = new Set(aims.flatMap(a => a.gaps)), found = new Map<string, { spot: Spot; cells: number[] }>();
  for (let turn = 0; turn < 4; turn++) {
    const cells = pieceCells(shape, turn);
    for (const gap of wanted) for (const [a, b] of cells) {
      const x = (gap % W) - a, y = Math.floor(gap / W) - b, all = cells.map(([c, d]) => [x + c, y + d] as const);
      if (!canBuild(board, me.side, all)) continue;
      const places = all.map(([c, d]) => at(c, d)), key = [...places].sort((m, n) => m - n).join();
      if (!found.has(key)) found.set(key, { spot: { x, y, turn }, cells: places });
    }
    yield;
  }
  const out = outside(board, corners);
  let best: Spot | null = null, most = -Infinity;
  const blocks = aims.map(a => new Set(a.goal.inside)); // a wall must not stand where the cannon goes
  const free = blocks.map(keep => Uint8Array.from(board.cells, (_, i) => +(!keep.has(i) && canBuild(board, me.side, [[i % W, Math.floor(i / W)]]))));
  /** Squares still missing, and a little more for each one that stands alone, because it takes a piece of its own. */
  const effort = (gaps: number[]): number => gaps.length + 0.4 * gaps.filter(i => !AROUND.some(([dx, dy]) => gaps.includes(i + dx + dy * W))).length;
  const quick: { spot: Spot; cells: number[]; plain: number; gun: number; guess: number }[] = [];
  for (const [n, f] of [...found.values()].entries()) {
    if (n % 30 === 0) yield;
    if (walk(f.spot) >= clock) continue;
    const left = aims.map((a, k) => (f.cells.some(i => blocks[k].has(i)) ? Infinity : effort(a.gaps.filter(i => !f.cells.includes(i)))));
    const [plain, gun] = [Math.min(...left.slice(0, bare.length), Infinity), Math.min(...left.slice(bare.length))];
    quick.push({ ...f, plain, gun, guess: Math.min(gun, plain + (now.safe ? Infinity : 0)) + walk(f.spot) * 0.05 });
  }
  // The best few for a bare castle and for one with a cannon.
  const bestFew = (by: (f: typeof quick[0]) => number) => [...quick].sort((a, b) => by(a) - by(b)).slice(0, TRIED);
  const tries = now.safe ? bestFew(f => f.guess) : [...new Set([...bestFew(f => f.gun + walk(f.spot) * 0.05), ...bestFew(f => f.plain + walk(f.spot) * 0.05)])];
  const lists = Array.from({ length: DREAMS }, () => [next ?? randomPiece(me.random), ...Array.from({ length: 6 }, () => randomPiece(me.random))]);
  yield;
  for (const { spot, cells } of tries) {
    const time = (clock - walk(spot)) / each, pieces = Math.floor(time + SLACK);
    let helps = false, plain = 0, gun = 0, fewest = Infinity, fewestGun = Infinity;
    for (const [n, { goal }] of aims.entries()) {
      if (cells.some(i => blocks[n].has(i))) continue;
      for (const i of cells) board.cells[i] = Cell.WALL; // try it, then take it back
      const gaps = gapsAround(board, me.side, goal.inside, corners);
      for (const i of cells) board.cells[i] = Cell.LAND;
      if (!gaps) continue;
      helps ||= gaps.length < aims[n].gaps.length;
      fewest = Math.min(fewest, gaps.length);
      if (n >= bare.length) fewestGun = Math.min(fewestGun, gaps.length);
      if (!now.ready) {
        for (const i of cells) free[n][i] = 0;
        const odds = chance(gaps, free[n], lists, pieces);
        for (const i of cells) free[n][i] = 1;
        plain = Math.max(plain, odds);
        if (n >= bare.length) gun = Math.max(gun, odds);
      }
      yield;
    }
    // Walls inside take room from cannons.
    const value = (now.safe ? 0 : plain) + GUN * gun - 0.01 * Math.min(fewest, 30) - 0.004 * Math.min(fewestGun, 30) - 0.01 * walk(spot) - cells.filter(i => !out[i]).length * (now.ready ? 0.001 : 0.002);
    if (helps && value > most) { most = value; best = spot; }
  }
  if (!best) yield;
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
