// The battle: aiming, firing, and what a ball does when it lands. No browser code.
import { Cell, H, HOME, W, at, landOf, type Shapes } from './board';
import { frontOf } from './shapes';
import { startRebuild } from './rebuild';
import { countDown, type Ball, type Intent, type Match, type Player, type Rules } from './match';

const EDGE = 1e-6; // keeps the aim just inside the first and last square, so rounding never tips it over a line
/** The other side's wall nearest the river, so the first shot does something. */
const aimStart = (side: 0 | 1, shapes: Shapes): { aimX: number; aimY: number } => {
  const x = HOME.x + frontOf(shapes[side === 0 ? 1 : 0]) + 0.5;
  return { aimX: side === 0 ? W - x : x, aimY: HOME.y + 0.5 };
};

/** Ends the cannon phase. Fires and hits from the last battle clear now, and every cannon is loaded. */
export function startBattle(match: Match, rules: Rules): void {
  match.phase = 'ready';
  match.timeLeft = rules.readySeconds;
  match.balls = [];
  match.board.hits.fill(0);
  match.board.burning.fill(0);
  for (const c of match.board.cannons) c.reload = 0;
  for (const p of match.players) Object.assign(p, { ...aimStart(p.side, match.shapes), broken: 0 });
  match.events.push({ kind: 'ready' });
}

/** One step of getting ready or of the battle. */
export function updateBattle(match: Match, intents: readonly [Intent, Intent], rules: Rules, dt: number): void {
  const open = match.phase === 'battle' && match.timeLeft > 0;
  for (const c of match.board.cannons) c.reload = c.reload - dt < 1e-6 ? 0 : c.reload - dt;
  for (const p of match.players) {
    const { ax, ay, fire } = intents[p.side];
    if (fire && open) shoot(match, p, rules); // before it moves, so the ball goes where the crosshair was shown
    const far = rules.aimSquaresPerSecond * dt;
    p.aimY = Math.min(H - EDGE, Math.max(EDGE, p.aimY + ay * far));
    const [min, last] = landOf(p.side === 0 ? 1 : 0, Math.floor(p.aimY)); // where the river bends, it pushes the aim along
    p.aimX = Math.min(last + 1 - EDGE, Math.max(min + EDGE, p.aimX + ax * far));
  }
  const flying: Ball[] = [];
  for (const ball of match.balls) {
    ball.time += dt;
    if (ball.time < ball.flight) flying.push(ball); else land(match, ball, rules);
  }
  match.balls = flying;

  countDown(match, dt);
  if (match.timeLeft > 0) return;
  if (match.phase === 'ready') {
    match.phase = 'battle';
    match.timeLeft = rules.battleSeconds;
    match.events.push({ kind: 'battle' });
  } else if (flying.length === 0) { // balls in the air still land
    startRebuild(match, rules);
  }
}

/** Fires the first loaded cannon, in the order they were placed. With none loaded, nothing happens. */
function shoot(match: Match, player: Player, rules: Rules): void {
  const index = match.board.cannons.findIndex(c => c.side === player.side && c.active && c.reload === 0);
  if (index < 0) return;
  const cannon = match.board.cannons[index];
  cannon.reload = rules.reloadSeconds;
  const fromX = cannon.x + 1, fromY = cannon.y + 1;
  const x = Math.floor(player.aimX), y = Math.floor(player.aimY);
  const distance = Math.hypot(x + 0.5 - fromX, y + 0.5 - fromY);
  match.balls.push({ side: player.side, fromX, fromY, x, y, time: 0, flight: rules.ballSeconds + distance * rules.ballSecondsPerSquare });
  match.events.push({ kind: 'fired', side: player.side, cannon: index });
}

function land(match: Match, { side, x, y }: Ball, rules: Rules): void {
  const { cells, hits, burning } = match.board, i = at(x, y);
  if (cells[i] === Cell.WALL) {
    cells[i] = Cell.LAND;
    match.players[side].broken++;
    match.events.push({ kind: 'wallHit', side, x, y });
  } else if (cells[i] !== Cell.LAND) {
    match.events.push({ kind: 'bounce', side, x, y });
  } else {
    if (!burning[i]) hits[i]++;
    const lit = !burning[i] && hits[i] >= rules.hitsToFire;
    if (lit) burning[i] = 1;
    match.events.push({ kind: lit ? 'ignite' : 'groundHit', side, x, y });
  }
}
