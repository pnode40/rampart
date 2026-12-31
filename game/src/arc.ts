// How high a cannonball is drawn. Looks only: the rules decide where and when it lands.

const RISE = 0.7; // the top of the arc, as a part of the distance flown
export const HIGHEST = 20; // squares, so the longest shots do not vanish for long above the top of the screen
const MUZZLE = 1; // where the ball starts, and where it ends: on top of a wall, or in the ground
const LANDING = 0.5;

/** `part` goes from 0, leaving the cannon, to 1, landing. Distance is in squares. */
export function ballHeight(part: number, distance: number): number {
  return MUZZLE + (LANDING - MUZZLE) * part + 4 * part * (1 - part) * Math.min(HIGHEST, RISE * distance);
}

/** A ball looks bigger the higher it is, as if it came towards you. */
export const ballSize = (height: number): number => 1 + Math.max(0, height - 1) * 0.045;

/**
 * The shadow straight below a ball: wide and faint under a high ball, small and dark just before it lands, so
 * the eye is drawn to the square that is about to be hit. `light` is how much of the ground still shows, 0 to 1.
 */
export function ballShadow(height: number): { size: number; light: number } {
  const up = Math.min(1, Math.max(0, height) / HIGHEST);
  return { size: 0.8 + up * 1.3, light: 0.25 + up * 0.45 };
}
