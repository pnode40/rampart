// Put into the real page by page.mjs. It is a made-up controller that plays Blue: each time the game reads
// the controllers, it decides one move and answers with sticks and buttons, so the game's own input,
// rules, computer opponent, sound and picture all run as they do for a person. The game never loads this.
import config from '../../data/config.json';
import { useBoard } from '../../src/game/board';
import { computerIntent, newComputer } from '../../src/game/computer';
import { STEP, type Intent, type Match } from '../../src/game/match';
import type {} from '../../src/hook'; // window.game
import { FOES, fingerprint, type Foe } from './run';

interface Start { seed: number; foe: Foe }
const A = 0, Y = 3, TURN_LEFT = 4, TURN_RIGHT = 5, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15;

function pad(held: number[], stick = [0, 0]): Gamepad {
  return { index: 0, id: 'Autopilot', mapping: 'standard', connected: true, axes: [...stick, 0, 0],
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: held.includes(i), touched: false, value: +held.includes(i) })) } as unknown as Gamepad;
}

/** Undoes the game's stick deadzone, so the game ends up with exactly this aim. */
function stickFor(x: number, y: number): [number, number] {
  const length = Math.hypot(x, y), dead = config.stickDeadzone;
  if (length === 0) return [0, 0];
  const push = dead + Math.min(1, length) * (1 - dead);
  return [x / length * push, y / length * push];
}

function buttonsFor({ dx, dy, ax, ay, turn, fire }: Intent): Gamepad {
  const held: number[] = [];
  if (dx) held.push(dx > 0 ? RIGHT : LEFT);
  if (dy) held.push(dy > 0 ? DOWN : UP);
  if (turn) held.push(turn > 0 ? TURN_RIGHT : TURN_LEFT);
  if (fire) held.push(A);
  return pad(held, stickFor(ax, ay));
}

let reads = 0; // the game reads the controllers once a step
/** Seconds of play since the page opened, in the game's own time: a slow computer plays slower than the clock. */
export const played = (): number => reads * STEP;
export const finalBoard = (): number => fingerprint((window.game!.state as Match).board.cells);

export function start({ seed, foe }: Start): void {
  useBoard('big');
  const mind = newComputer(0, seed), rules = { ...config, ...FOES[foe] };
  navigator.getGamepads = () => {
    reads++;
    const game = window.game!, match = game.state as Match;
    if (game.scene === 'join') return [pad(reads % 2 ? [] : [Y])]; // the top button: play against the computer
    if (game.scene === 'choose') return [pad(reads % 2 ? [] : [A])];
    if (game.scene !== 'play' || match.phase === 'over') return [pad([])];
    return [buttonsFor(computerIntent(mind, match, rules, STEP))];
  };
}

/** Plays without drawing until this phase of this round, or the end. True when it got there. */
export function skipTo(round: number, phase: Match['phase']): boolean {
  const game = window.game!;
  const there = (): boolean => { const m = game.state as Match; return game.scene === 'play' && m.round === round && m.phase === phase; };
  for (let i = 0; i < 60 * 60 * 12 && !there() && (game.state as Match).phase !== 'over'; i++) game.step(1, false);
  game.step(0);
  return there();
}
