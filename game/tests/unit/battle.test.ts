import { describe, expect, it } from 'vitest';
import rules from '../../data/config.json';
import { Cell, at } from '../../src/game/board';
import { STEP, canPlace, newMatch, nextRound, update, type Intent, type Match } from '../../src/game/match';

const idle: Intent = { dx: 0, dy: 0, ax: 0, ay: 0, turn: 0, fire: false };
const fire: Intent = { ...idle, fire: true };
const step = (m: Match, left = idle, right = idle) => update(m, [left, right], rules, STEP);
const run = (m: Match, seconds: number) => { for (let i = 0; i < Math.round(seconds / STEP); i++) step(m); };
/** A match at the first moment of battle, with this many cannons on the left and 1 on the right. */
function battle(cannons = 1): Match {
  const m = newMatch(rules, 1);
  const spots = [[6, 8], [8, 8], [10, 8], [6, 12], [8, 12]];
  for (const [x, y] of spots.slice(0, cannons)) { m.players[0].left = 2; Object.assign(m.players[0], { x, y }); step(m, fire); }
  step(m, idle, fire);
  m.players.forEach(p => { p.left = 0; });
  step(m);
  expect(m.phase).toBe('ready');
  while (m.phase === 'ready') step(m);
  expect([m.phase, m.timeLeft]).toEqual(['battle', rules.battleSeconds]);
  return m;
}
const aim = (m: Match, x: number, y: number) => { m.players[0].aimX = x + 0.5; m.players[0].aimY = y + 0.5; };
/** Drops a ball from the left side on a square, now. */
function drop(m: Match, x: number, y: number) {
  m.balls.push({ side: 0, fromX: 7, fromY: 9, x, y, time: 1, flight: 1 });
  step(m);
}

describe('getting ready', () => {
  it('lets both sides aim but not fire', () => {
    const m = newMatch(rules, 1);
    m.players.forEach(p => { p.left = 0; });
    step(m);
    const x = m.players[0].aimX;
    step(m, { ...fire, ax: 1 });
    expect(m.players[0].aimX).toBeGreaterThan(x);
    expect(m.balls).toEqual([]);
  });
});

describe('aiming', () => {
  it('moves one square for each square of push, back from every edge', () => {
    for (const [ax, ay] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const m = battle();
      for (let i = 0; i < 300; i++) step(m, { ...idle, ax: -ax, ay: -ay });
      const from = [Math.floor(m.players[0].aimX), Math.floor(m.players[0].aimY)];
      for (let n = 1; n <= 8; n++) {
        for (let i = 0; i < 3; i++) step(m, { ...idle, ax, ay });
        expect([Math.floor(m.players[0].aimX), Math.floor(m.players[0].aimY)]).toEqual([from[0] + ax * n, from[1] + ay * n]);
      }
    }
  });
  it('moves smoothly at the set speed', () => {
    const m = battle(), x = m.players[0].aimX;
    for (let i = 0; i < 30; i++) step(m, { ...idle, ax: 0.5 });
    expect(m.players[0].aimX - x).toBeCloseTo(rules.aimSquaresPerSecond * 0.25, 5);
  });

  it("stays on the other side's land", () => {
    const m = battle();
    const square = () => m.players.map(p => [Math.floor(p.aimX), Math.floor(p.aimY)]);
    for (let i = 0; i < 300; i++) step(m, { ...idle, ax: -1, ay: -1 }, { ...idle, ax: 1, ay: 1 });
    expect(square()).toEqual([[21, 0], [16, 21]]);
    for (let i = 0; i < 300; i++) step(m, { ...idle, ax: 1, ay: 1 }, { ...idle, ax: -1, ay: -1 });
    expect(square()).toEqual([[37, 21], [0, 0]]);
  });

  it('starts on a wall for both sides, mirrored', () => {
    const m = battle();
    for (const p of m.players) expect(m.board.cells[at(Math.floor(p.aimX), Math.floor(p.aimY))]).toBe(Cell.WALL);
    expect(m.players[0].aimX + m.players[1].aimX).toBe(38);
  });
});

describe('firing', () => {
  it('fires one cannon a press, in the order they were placed', () => {
    const m = battle(2);
    step(m, fire);
    expect(m.balls.map(b => [b.fromX, b.fromY])).toEqual([[7, 9]]);
    step(m, fire);
    expect(m.balls.map(b => b.fromX)).toEqual([7, 9]);
    step(m, fire);
    expect(m.balls.length).toBe(2); // none ready, so nothing fires
    step(m);
    expect(m.balls.length).toBe(2); // and the press is not kept for later
  });

  it('reloads in 2.5 seconds', () => {
    const m = battle();
    step(m, fire);
    run(m, 2.5 - 2 * STEP);
    m.balls = [];
    step(m, fire);
    expect(m.balls.length).toBe(0);
    step(m, fire);
    expect(m.balls.length).toBe(1);
  });

  it('takes longer to reach far squares', () => {
    const near = battle(), far = battle();
    aim(near, 21, 9); aim(far, 37, 21);
    step(near, fire); step(far, fire);
    expect(near.balls[0].flight).toBeGreaterThan(2.7);
    expect(far.balls[0].flight).toBeGreaterThan(near.balls[0].flight);
    expect(far.balls[0].flight).toBeLessThan(3.7);
  });

  it('leaves out a cannon that is not walled in when the round starts, until it is again', () => {
    const m = battle();
    const round = () => {
      nextRound(m, rules);
      m.players.forEach(p => { p.left = 0; });
      while (m.phase !== 'battle') step(m);
      step(m, fire, fire);
      return m.balls.map(b => b.side);
    };
    m.board.cells[at(8, 7)] = Cell.LAND;
    expect(round()).toEqual([1]);
    m.board.cells[at(8, 7)] = Cell.WALL;
    expect(round()).toEqual([0, 1]);
  });

  it('lets a walled-in cannon keep firing after its wall breaks', () => {
    const m = battle();
    m.board.cells[at(8, 7)] = Cell.LAND;
    step(m, fire);
    expect(m.balls.length).toBe(1);
  });
});

describe('landing', () => {
  it('breaks a wall in one hit, and counts it', () => {
    const m = battle();
    aim(m, 25, 10);
    step(m, fire);
    run(m, 5);
    expect(m.board.cells[at(25, 10)]).toBe(Cell.LAND);
    expect(m.players.map(p => p.broken)).toEqual([1, 0]);
    expect(m.board.hits[at(25, 10)]).toBe(0);
  });

  it('counts a second ball on the same wall as a ground hit', () => {
    const m = battle();
    drop(m, 25, 10); drop(m, 25, 10);
    expect([m.players[0].broken, m.board.hits[at(25, 10)]]).toEqual([1, 1]);
  });

  it('lights a fire on the fifth ground hit, not before', () => {
    const m = battle();
    for (let i = 0; i < 4; i++) drop(m, 30, 3);
    expect(m.board.burning[at(30, 3)]).toBe(0);
    drop(m, 30, 3);
    expect(m.board.burning[at(30, 3)]).toBe(1);
    expect(m.events).toEqual([{ kind: 'ignite', side: 0, x: 30, y: 3 }]);
    expect(m.board.burning.reduce((a, b) => a + b)).toBe(1);
  });

  it('does nothing to castles and cannons', () => {
    const m = battle();
    const before = [...m.board.cells];
    for (let i = 0; i < 6; i++) { drop(m, 28, 10); drop(m, 30, 8); }
    expect([...m.board.cells]).toEqual(before);
    expect(m.board.burning.some(Boolean)).toBe(false);
  });
});

describe('the end of the battle', () => {
  it('comes after 15 seconds', () => {
    const m = battle();
    run(m, 15 - STEP);
    expect(m.phase).toBe('battle');
    step(m);
    expect(m.phase).toBe('regroup');
  });

  it('waits for balls in the air, but allows no more shots', () => {
    const m = battle(2);
    run(m, 15 - 2 * STEP);
    aim(m, 25, 10);
    step(m, fire); step(m); step(m, fire);
    expect([m.phase, m.timeLeft, m.balls.length]).toEqual(['battle', 0, 1]);
    run(m, 4);
    expect([m.phase, m.board.cells[at(25, 10)]]).toEqual(['regroup', Cell.LAND]);
  });
});

describe('the next round', () => {
  it('starts clean, and leaves broken walls broken', () => {
    const m = battle();
    drop(m, 25, 10);
    m.board.burning[at(25, 11)] = 1; m.board.cells[at(25, 11)] = Cell.LAND;
    m.balls.push({ side: 0, fromX: 7, fromY: 9, x: 30, y: 3, time: 0, flight: 1 });
    nextRound(m, rules);
    expect([m.phase, m.balls.length, m.timeLeft]).toEqual(['cannons', 0, rules.cannonSeconds]);
    expect([10, 11].map(y => m.board.cells[at(25, y)])).toEqual([Cell.LAND, Cell.LAND]);
    expect(m.players.map(p => p.left)).toEqual([2, 0]);
  });

  it('keeps fires through the cannon phase, where they block cannons, then puts them out', () => {
    const m = battle();
    for (let i = 0; i < 5; i++) drop(m, 26, 12);
    drop(m, 27, 13);
    nextRound(m, rules);
    expect(m.board.burning[at(26, 12)]).toBe(1);
    expect(canPlace(m, 1, 26, 12, rules)).toBe(false);
    expect(canPlace(m, 1, 28, 12, rules)).toBe(true);
    m.players.forEach(p => { p.left = 0; });
    step(m);
    expect(m.phase).toBe('ready');
    expect([m.board.burning.some(Boolean), m.board.hits.some(Boolean)]).toEqual([false, false]);
  });
});
