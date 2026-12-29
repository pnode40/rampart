// A made-up controller for the checks: it turns the moves a side wants into sticks and buttons.
import config from '../../data/config.json';
import type { Intent } from '../../src/game/match';

export const A = 0, Y = 3;
const TURN_LEFT = 4, TURN_RIGHT = 5, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15;

export function pad(held: number[], stick = [0, 0]): Gamepad {
  return { index: 0, id: 'Autopilot', mapping: 'standard', connected: true, axes: [...stick, 0, 0],
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: held.includes(i), touched: false, value: +held.includes(i) })) } as unknown as Gamepad;
}

/** Undoes the game's stick deadzone. */
function stickFor(x: number, y: number): [number, number] {
  const length = Math.hypot(x, y), dead = config.stickDeadzone;
  if (length === 0) return [0, 0];
  const push = dead + Math.min(1, length) * (1 - dead);
  return [x / length * push, y / length * push];
}

export function buttonsFor({ dx, dy, ax, ay, turn, fire }: Intent): Gamepad {
  const held: number[] = [];
  if (dx) held.push(dx > 0 ? RIGHT : LEFT);
  if (dy) held.push(dy > 0 ? DOWN : UP);
  if (turn) held.push(turn > 0 ? TURN_RIGHT : TURN_LEFT);
  if (fire) held.push(A);
  return pad(held, stickFor(ax, ay));
}
