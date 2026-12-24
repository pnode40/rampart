// The rebuild: moving, turning and placing wall pieces. No browser code.
import { Cell, H, HOME, W, at, inBoard, isWalledIn, landOf, outside, sideOf, type Board, type Shapes, type Side } from './board';
import { frontOf } from './shapes';
import { checkRound, countDown, type Intent, type Match, type Player, type Rules } from './match';
import { PIECES, deal, pieceCells, type Square } from './pieces';

/** Where a piece first appears: by the wall nearest the river, where most shots land. */
const start = (side: Side, shapes: Shapes): { x: number; y: number } => {
  const x = HOME.x + frontOf(shapes[side]) + 1;
  return { x: side === 0 ? x : W - 1 - x, y: HOME.y };
};

/** Ends the battle and hands out the first piece. */
export function startRebuild(match: Match, rules: Rules): void {
  match.phase = 'regroup';
  match.timeLeft = rules.readySeconds;
  match.balls = [];
  match.pieces = match.stackedPieces ?? deal(match.seed, match.round);
  for (const p of match.players) {
    Object.assign(p, start(p.side, match.shapes));
    p.piece = 0;
    p.turn = 0;
    skipUnfit(match, p);
    keepInside(match, p);
  }
  match.events.push({ kind: 'regroup' });
}

/** The board squares under the piece a side is holding, or null when it has none. */
export function heldCells(match: Match, side: Side): Square[] | null {
  const p = match.players[side], shape = match.pieces[p.piece];
  return shape === undefined ? null : pieceCells(shape, p.turn).map(([x, y]) => [p.x + x, p.y + y]);
}

/** True when every square is empty land on this side and not burning. */
export function canBuild(board: Board, side: Side, cells: readonly Square[]): boolean {
  return cells.every(([x, y]) => inBoard(x, y) && sideOf(x, y) === side && board.cells[at(x, y)] === Cell.LAND && !board.burning[at(x, y)]);
}

function fitsSomewhere(board: Board, side: Side, shape: number): boolean {
  for (let turn = 0; turn < 4; turn++) {
    const cells = pieceCells(shape, turn);
    for (let y = -2; y < H + 2; y++) for (let x = -2; x < W + 2; x++) {
      if (canBuild(board, side, cells.map(([a, b]) => [a + x, b + y]))) return true;
    }
  }
  return false;
}

/** Moves on to the first piece that fits anywhere. When none does, the side has no piece left. */
function skipUnfit(match: Match, p: Player): void {
  const fits = new Map<number, boolean>();
  while (p.piece < match.pieces.length) {
    const shape = match.pieces[p.piece];
    if (!fits.has(shape)) fits.set(shape, fitsSomewhere(match.board, p.side, shape));
    if (fits.get(shape)) return;
    if (fits.size === PIECES.length) p.piece = match.pieces.length; else p.piece++;
  }
}

/** Slides the held piece back onto this side's land. */
function keepInside(match: Match, p: Player): void {
  const cells = heldCells(match, p.side);
  if (!cells) return;
  const ys = cells.map(c => c[1]), up = Math.max(0, -Math.min(...ys)) - Math.max(0, Math.max(...ys) - (H - 1));
  p.y += up;
  // Each square has its own row, and the river may bend between them.
  const land = cells.map(([x, y]) => [x, ...landOf(p.side, y + up)] as const);
  p.x += Math.max(0, ...land.map(([x, min]) => min - x)) - Math.max(0, ...land.map(([x, , max]) => x - max));
}

const safeCastles = (match: Match, side: Side, rules: Rules): number => {
  const out = outside(match.board, rules.cornersCountAsClosed);
  return match.board.castles.filter(c => c.side === side && isWalledIn(out, c.x, c.y)).length;
};

/** One step of getting ready to rebuild, or of the rebuild. */
export function updateRebuild(match: Match, intents: readonly [Intent, Intent], rules: Rules, dt: number): void {
  for (const p of match.players) {
    const { dx, dy, turn, fire } = intents[p.side];
    if (!heldCells(match, p.side)) continue;
    p.x += dx;
    p.y += dy;
    if (turn) { p.turn = (p.turn + turn + 4) % 4; match.events.push({ kind: 'turned', side: p.side }); }
    keepInside(match, p);
    if (fire && match.phase === 'rebuild') build(match, p, rules);
  }
  countDown(match, dt);
  if (match.phase === 'regroup') {
    if (match.timeLeft > 0) return;
    match.phase = 'rebuild';
    match.timeLeft = rules.rebuildSeconds;
    match.events.push({ kind: 'rebuild' });
  } else if (match.timeLeft === 0 || match.players.every(p => !heldCells(match, p.side))) checkRound(match, rules);
}

function build(match: Match, p: Player, rules: Rules): void {
  const cells = heldCells(match, p.side)!;
  if (!canBuild(match.board, p.side, cells)) { match.events.push({ kind: 'refused', side: p.side }); return; }
  const before = safeCastles(match, p.side, rules);
  for (const [x, y] of cells) match.board.cells[at(x, y)] = Cell.WALL;
  match.events.push({ kind: 'built', side: p.side });
  if (safeCastles(match, p.side, rules) > before) match.events.push({ kind: 'safe', side: p.side });
  p.piece++;
  p.turn = 0;
  skipUnfit(match, p);
  keepInside(match, p);
}
