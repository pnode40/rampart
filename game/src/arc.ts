// How high a cannonball is drawn. Looks only: the rules decide where and when it lands.

const RISE = 0.45; // the top of the arc, as a part of the distance flown. The original looks about the same
const HIGHEST = 13; // squares, so the longest shots do not vanish for long above the top of the screen
const MUZZLE = 1; // where the ball starts, and where it ends: on top of a wall, or in the ground
const LANDING = 0.5;

/** `part` goes from 0, leaving the cannon, to 1, landing. Distance is in squares. */
export function ballHeight(part: number, distance: number): number {
  return MUZZLE + (LANDING - MUZZLE) * part + 4 * part * (1 - part) * Math.min(HIGHEST, RISE * distance);
}

/** A ball looks bigger the higher it is, as if it came towards you. */
export const ballSize = (height: number): number => 1 + Math.max(0, height - 1) * 0.045;
