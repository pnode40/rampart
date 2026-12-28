// Controllers and keyboard, turned into what each side asks for. The browser's pads are passed in,
// so the tests can use made-up ones.
import type { Side } from './game/board';
import type { Intent } from './game/match';

/** The parts of a browser Gamepad the game reads. */
export interface Pad {
  readonly index: number;
  readonly id: string;
  readonly mapping: string;
  readonly axes: readonly number[];
  readonly buttons: readonly { readonly pressed: boolean }[];
}

export type Slot = { kind: 'pad'; index: number } | { kind: 'keys' } | { kind: 'computer' } | null;

export interface InputConfig { stickDeadzone: number; holdDelaySeconds: number; holdRepeatSeconds: number; aimSquaresPerSecond: number }

const FIRE = 0, ALONE = 3, TURN_LEFT = 4, TURN_RIGHT = 5, START = 9, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15; // the standard layout
const KEYS = [
  { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', fire: 'Space', turnLeft: 'KeyQ', turnRight: 'KeyE' },
  { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', fire: 'Enter', turnLeft: 'Comma', turnRight: 'Period' },
] as const;

/** Ignores small movements in a circle around the centre, then grows smoothly from 0 to 1. */
export function roundDeadzone(x: number, y: number, dead: number): [number, number] {
  const length = Math.hypot(x, y);
  if (length <= dead) return [0, 0];
  const scale = (Math.min(1, length) - dead) / (1 - dead) / length;
  return [x * scale, y * scale];
}

/** The nearest of 8 directions, or none when the stick is centred. */
export function eightWay(x: number, y: number): [number, number] {
  if (x === 0 && y === 0) return [0, 0];
  const angle = Math.round(Math.atan2(y, x) / (Math.PI / 4)) * (Math.PI / 4);
  return [Math.round(Math.cos(angle)) + 0, Math.round(Math.sin(angle)) + 0]; // + 0 turns -0 into 0
}

/** One step when a direction is first held, a wait, then steady steps. */
class Repeat {
  private last = '0,0';
  private wait = 0;
  constructor(private config: InputConfig) {}
  step([dx, dy]: [number, number], dt: number): [number, number] {
    const now = `${dx},${dy}`;
    if (now === '0,0') { this.last = now; return [0, 0]; }
    if (now !== this.last) { this.last = now; this.wait = this.config.holdDelaySeconds; return [dx, dy]; }
    this.wait -= dt;
    if (this.wait > 0) return [0, 0];
    this.wait += this.config.holdRepeatSeconds;
    return [dx, dy];
  }
}

const TAP_SECONDS = 0.15; // let go within this time and it was a tap
const FLICK_SECONDS = 0.2; // a stick needs a little longer to go out and come back
const FLICK = 0.3; // a stick pushed this far past the dead middle is a flick; less than this is a gentle tilt
const FULL = 0.9; // and this far is a full push
const SPRING_SECONDS = 0.1; // a stick let go can spring back past the middle for this long

/**
 * Turns a held direction into crosshair movement. A tap, or a flick of the stick, moves exactly one square.
 * Held for longer, the crosshair glides. A gentle tilt only glides, slowly, for fine aim.
 */
class Glide {
  /** Squares still to move for the taps so far. */
  private owed: [number, number] = [0, 0];
  private last: [number, number] = [0, 0];
  /** How long each direction has been held. */
  private held: [number, number] = [0, 0];
  /** The stick since it left the middle: for how long, how far it has moved the crosshair, and the flick, if it went far enough to be one. */
  private stick: { time: number; moved: [number, number]; flick: { most: number; to: [number, number]; left: [number, number] } | null } | null = null;
  /** How much longer a small push is only the stick springing back. */
  private spring = 0;
  constructor(private config: InputConfig) {}
  step(aim: [number, number], stick: boolean, dt: number): [number, number] {
    const reach = this.config.aimSquaresPerSecond * dt, both = [0, 1] as const;
    let free: [number, number] = [0, 0];
    if (stick) {
      this.last = [0, 0];
      this.held = [0, 0];
      const push = Math.hypot(...aim), to = eightWay(...aim);
      let now = this.stick ??= { time: 0, moved: [0, 0], flick: null };
      const turned = now.flick !== null && push >= FLICK && now.time < FLICK_SECONDS - 1e-6 && to[0] * now.flick.to[0] + to[1] * now.flick.to[1] <= 0;
      if (turned) { this.settle(); now = this.stick = { time: 0, moved: [0, 0], flick: null }; } // straight from one flick into another
      if (push >= FLICK && !now.flick && now.time < FLICK_SECONDS - 1e-6) now.flick = { most: push, to, left: [to[0] - now.moved[0], to[1] - now.moved[1]] };
      const flick = now.flick;
      if (flick && push > flick.most) {
        for (const k of both) flick.left[k] += to[k] - flick.to[k];
        flick.most = push;
        flick.to = to;
      }
      if (now.time > FLICK_SECONDS - 1e-6) free = aim;
      else if (flick) { // no further than the one square until it has been held a while
        const left = Math.hypot(...flick.left), share = left > 1e-6 ? Math.min((flick.most < FULL ? push : 1) * reach, left) / left : 0;
        for (const k of both) { free[k] = flick.left[k] * share / reach; flick.left[k] -= flick.left[k] * share; }
      } else if (this.spring <= 0) {
        free = aim;
        for (const k of both) now.moved[k] += aim[k] * reach;
      }
      now.time += dt;
    } else {
      if (this.stick) { if (this.stick.time < FLICK_SECONDS + dt / 2) this.settle(); this.stick = null; }
      const to: [number, number] = [Math.sign(aim[0]), Math.sign(aim[1])];
      for (const k of both) {
        if (to[k] !== this.last[k]) { this.held[k] = 0; this.owed[k] += to[k]; }
        if (to[k]) this.held[k] += dt;
        if (this.held[k] > TAP_SECONDS) free[k] = aim[k];
      }
      this.last = to;
    }
    this.spring -= dt;
    const far = Math.hypot(...this.owed);
    if (far < 1e-6) { this.owed = [0, 0]; return free; }
    const share = Math.min(reach, far) / far / reach, out: [number, number] = [this.owed[0] * share + free[0], this.owed[1] * share + free[1]];
    const fit = 1 / Math.max(1, Math.hypot(...out)); // never faster than a full push
    for (const k of both) { out[k] *= fit; this.owed[k] -= this.owed[k] * share * reach * fit; }
    return out;
  }
  /** The stick was let go in time: finish the square, and expect it to spring back. */
  private settle(): void {
    const flick = this.stick?.flick;
    if (!flick) return;
    for (const k of [0, 1] as const) this.owed[k] += flick.left[k];
    this.spring = SPRING_SECONDS;
  }
}

interface PadNow { pad: Pad; held: Set<number>; dir: [number, number]; aim: [number, number]; /** The aim comes from the stick, not the cross. */ stick: boolean }

/** Shortens a direction to 1, so diagonals are not faster. */
function unit([x, y]: [number, number]): [number, number] {
  const length = Math.max(1, Math.hypot(x, y));
  return [x / length, y / length];
}

export class Input {
  /** Who plays the left and the right side. */
  slots: [Slot, Slot] = [null, null];
  private pads = new Map<number, PadNow>();
  private padHits = new Map<number, Set<number>>();
  private down = new Set<string>();
  private hits = new Set<string>();
  private nextHits = new Set<string>();
  private repeats: [Repeat, Repeat];
  private glides: [Glide, Glide];
  /** Controls held when the window lost focus. They count again once released. */
  private stale = new Set<string>();

  constructor(private config: InputConfig) {
    this.repeats = [new Repeat(config), new Repeat(config)];
    this.glides = [new Glide(config), new Glide(config)];
  }

  keyDown(code: string): void { if (!this.down.has(code)) { this.down.add(code); this.nextHits.add(code); } }
  keyUp(code: string): void { this.down.delete(code); }

  /** Reads everything once a step. The browser may list empty slots, which are skipped. */
  poll(list: readonly (Pad | null)[]): void {
    this.hits = this.nextHits;
    this.nextHits = new Set();
    const before = this.pads;
    this.pads = new Map();
    this.padHits = new Map();
    for (const pad of list) {
      if (!pad) continue;
      const held = new Set<number>();
      pad.buttons.forEach((b, i) => {
        const name = `${pad.index}:${i}`;
        if (!b.pressed) this.stale.delete(name);
        else if (!this.stale.has(name)) held.add(i);
      });
      let stick = roundDeadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0, this.config.stickDeadzone);
      const name = `${pad.index}:stick`;
      if (stick[0] === 0 && stick[1] === 0) this.stale.delete(name);
      else if (this.stale.has(name)) stick = [0, 0];
      const cross: [number, number] = [+held.has(RIGHT) - +held.has(LEFT), +held.has(DOWN) - +held.has(UP)];
      this.pads.set(pad.index, { pad, held, dir: cross[0] || cross[1] ? cross : eightWay(...stick), aim: cross[0] || cross[1] ? unit(cross) : stick, stick: !cross[0] && !cross[1] && !!(stick[0] || stick[1]) });
      const was = before.get(pad.index)?.held;
      this.padHits.set(pad.index, new Set([...held].filter(i => !was?.has(i))));
    }
  }

  /** Lets go of everything, for when the window loses focus. */
  letGo(): void {
    this.down.clear();
    this.hits.clear();
    this.nextHits.clear();
    this.repeats = [new Repeat(this.config), new Repeat(this.config)];
    this.glides = [new Glide(this.config), new Glide(this.config)];
    for (const now of this.pads.values()) {
      const { pad } = now;
      now.held = new Set();
      now.dir = now.aim = [0, 0];
      pad.buttons.forEach((_, i) => this.stale.add(`${pad.index}:${i}`));
      this.stale.add(`${pad.index}:stick`);
    }
    this.padHits = new Map();
  }

  /** The sides whose controller is no longer there. */
  lost(): Side[] {
    return ([0, 1] as const).filter(side => {
      const slot = this.slots[side];
      return slot?.kind === 'pad' && !this.pads.has(slot.index);
    });
  }

  /**
   * Gives a free side to whoever presses the bottom button, Space (left) or Enter (right). A side
   * whose controller is missing counts as free. Returns the sides that were taken.
   */
  join(): Side[] {
    const joined: Side[] = [];
    const missing = this.lost();
    const free = (side: Side): boolean => !joined.includes(side) && (!this.slots[side] || missing.includes(side));
    for (const [index, hits] of this.padHits) {
      const taken = this.slots.some(s => s?.kind === 'pad' && s.index === index);
      const side = ([0, 1] as const).find(free);
      if (hits.has(FIRE) && !taken && side !== undefined) { this.slots[side] = { kind: 'pad', index }; joined.push(side); }
    }
    for (const side of [0, 1] as const) {
      if (this.hits.has(KEYS[side].fire) && free(side)) { this.slots[side] = { kind: 'keys' }; joined.push(side); }
    }
    return joined;
  }

  /**
   * Gives the free side to the computer when a player asks for it with the top button or C. When nobody
   * has joined yet, whoever asks plays the left side. Returns true when the computer joined.
   */
  playAlone(): boolean {
    if (this.slots.every(Boolean)) return false;
    const empty = !this.slots.some(Boolean);
    const pad = [...this.padHits].find(([index, hits]) => hits.has(ALONE) && (empty || this.slots.some(s => s?.kind === 'pad' && s.index === index)));
    if (!pad && !this.hits.has('KeyC')) return false;
    if (empty) this.slots[0] = pad ? { kind: 'pad', index: pad[0] } : { kind: 'keys' };
    this.slots[this.slots[0] ? 1 : 0] = { kind: 'computer' };
    return true;
  }

  /** What each side asks for in this step. The computer's moves come from game/computer.ts. */
  intents(dt: number): [Intent, Intent] {
    const alone = this.slots.some(s => s?.kind === 'computer');
    const one = (side: Side): Intent => {
      const slot = this.slots[side];
      // The only player may use any controller and either half of the keyboard, however they joined.
      const human = slot && slot.kind !== 'computer';
      const pads = human && alone ? [...this.pads.keys()] : slot?.kind === 'pad' ? [slot.index] : [];
      const halves = human && alone ? KEYS : slot?.kind === 'keys' ? [KEYS[side]] : [];
      let dir: [number, number] = [0, 0], aim = dir, stick = false, fire = false, turn = 0;
      /** The first device that points somewhere decides the direction. */
      const add = (toDir: [number, number], toAim: [number, number], fires: boolean, turns: number, onStick = false): void => {
        if (!dir[0] && !dir[1]) [dir, aim, stick] = [toDir, toAim, onStick];
        fire ||= fires;
        turn ||= turns;
      };
      for (const index of pads) {
        const now = this.pads.get(index), hits = this.padHits.get(index);
        if (now) add(now.dir, now.aim, hits?.has(FIRE) ?? false, +(hits?.has(TURN_RIGHT) ?? false) - +(hits?.has(TURN_LEFT) ?? false), now.stick);
      }
      for (const keys of halves) {
        const on = (code: string): number => +(this.down.has(code) || this.hits.has(code));
        const to: [number, number] = [on(keys.right) - on(keys.left), on(keys.down) - on(keys.up)];
        add(to, unit(to), this.hits.has(keys.fire), +this.hits.has(keys.turnRight) - +this.hits.has(keys.turnLeft));
      }
      const [dx, dy] = this.repeats[side].step(dir, dt);
      const [ax, ay] = this.glides[side].step(aim, stick, dt);
      return { dx, dy, ax, ay, turn: turn as Intent['turn'], fire };
    };
    return [one(0), one(1)];
  }

  /** True for one step when Start or Esc goes down. */
  pausePressed(): boolean {
    return this.hits.has('Escape') || [...this.padHits.values()].some(h => h.has(START));
  }

  pressed(code: string): boolean { return this.hits.has(code); }

  /** The controllers the browser can see, for the join screen. */
  seen(): Pad[] { return [...this.pads.values()].map(p => p.pad); }
}
