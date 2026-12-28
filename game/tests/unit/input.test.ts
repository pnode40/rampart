import { describe, expect, it } from 'vitest';
import config from '../../data/config.json';
import { Input, eightWay, roundDeadzone, type Pad } from '../../src/input';

const DT = 1 / 60;
function pad(index: number, held: number[] = [], stick: [number, number] = [0, 0]): Pad {
  return { index, id: `pad ${index}`, mapping: 'standard', axes: [...stick, 0, 0],
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: held.includes(i) })) };
}
const input = () => new Input(config);
/** Polls once, joins whoever pressed, and returns the slots. */
const joins = (i: Input, pads: (Pad | null)[]) => { i.poll(pads); i.join(); return i.slots; };
const act = (i: Input, pads: (Pad | null)[]) => { i.poll(pads); return i.intents(DT); };

describe('the stick', () => {
  it('has a round deadzone, the same in every direction', () => {
    const r = 0.29, d = r * Math.SQRT1_2;
    expect(roundDeadzone(r, 0, 0.3)).toEqual([0, 0]);
    expect(roundDeadzone(d, d, 0.3)).toEqual([0, 0]);
    expect(roundDeadzone(0.25, 0.25, 0.3)[0]).toBeGreaterThan(0); // a square deadzone would ignore this
    expect(roundDeadzone(1, 0, 0.3)).toEqual([1, 0]);
  });

  it('snaps to 8 directions', () => {
    expect(eightWay(1, 0.2)).toEqual([1, 0]);
    expect(eightWay(-0.7, 0.7)).toEqual([-1, 1]);
    expect(eightWay(0, 0)).toEqual([0, 0]);
  });
});

describe('joining', () => {
  it('puts the first pad to press on the left, skipping empty slots', () => {
    const i = input();
    joins(i, [null, pad(1), null, pad(3, [0])]);
    expect(i.slots).toEqual([{ kind: 'pad', index: 3 }, null]);
    joins(i, [null, pad(1, [0]), null, pad(3, [0])]);
    expect(i.slots).toEqual([{ kind: 'pad', index: 3 }, { kind: 'pad', index: 1 }]);
  });

  it('never gives one pad both sides', () => {
    const i = input();
    joins(i, [pad(0, [0])]); joins(i, [pad(0)]); joins(i, [pad(0, [0])]);
    expect(i.slots).toEqual([{ kind: 'pad', index: 0 }, null]);
  });

  it('ties Space to the left and Enter to the right', () => {
    const i = input();
    i.keyDown('Enter'); joins(i, []);
    expect(i.slots).toEqual([null, { kind: 'keys' }]);
    i.keyDown('Space'); joins(i, []);
    expect(i.slots).toEqual([{ kind: 'keys' }, { kind: 'keys' }]);
  });
});

describe('playing alone', () => {
  const alone = (i: Input, pads: (Pad | null)[]) => { i.poll(pads); return i.playAlone(); };
  it('seats a controller on the left and the computer on the right with one press of the top button', () => {
    const i = input();
    expect(alone(i, [pad(0, [3])])).toBe(true);
    expect(i.slots).toEqual([{ kind: 'pad', index: 0 }, { kind: 'computer' }]);
    expect(act(i, [pad(0)])[1]).toEqual({ dx: 0, dy: 0, ax: 0, ay: 0, turn: 0, fire: false });
  });
  it('also works with C, and after joining, and gives the computer the free side', () => {
    const i = input();
    i.keyDown('KeyC');
    expect(alone(i, [])).toBe(true);
    expect(i.slots).toEqual([{ kind: 'keys' }, { kind: 'computer' }]);
    const right = input();
    right.keyDown('Enter'); joins(right, []); right.keyDown('KeyC');
    expect(alone(right, [])).toBe(true);
    expect(right.slots).toEqual([{ kind: 'computer' }, { kind: 'keys' }]);
  });
  it('lets the only player use any controller and either half of the keyboard, however they joined', () => {
    for (const byKey of [true, false]) {
      const i = input();
      if (byKey) i.keyDown('KeyC');
      expect(alone(i, [pad(0, byKey ? [] : [3]), pad(1)])).toBe(true);
      const none = [pad(0), pad(1)];
      const tap = (code: string) => { i.keyDown(code); const now = act(i, none); i.keyUp(code); act(i, none); return now; };
      for (const code of ['KeyD', 'ArrowRight']) expect(tap(code).map(a => a.dx)).toEqual([1, 0]);
      for (const code of ['Space', 'Enter']) expect(tap(code).map(a => a.fire)).toEqual([true, false]);
      for (const code of ['KeyE', 'Period']) expect(tap(code).map(a => a.turn)).toEqual([1, 0]);
      for (const n of [0, 1]) {
        const with_ = (held: number[], stick?: [number, number]) => { const now = act(i, none.map((p, k) => (k === n ? pad(n, held, stick) : p))); act(i, none); return now; };
        expect(with_([], [1, 0]).map(a => [a.dx, a.ax])).toEqual([[1, 1], [0, 0]]);
        expect(with_([15]).map(a => a.dx)).toEqual([1, 0]);
        expect(with_([0]).map(a => a.fire)).toEqual([true, false]);
        expect(with_([5]).map(a => a.turn)).toEqual([1, 0]);
      }
    }
  });
  it('ignores the top button of a controller that has not joined, and a full game', () => {
    const i = input();
    joins(i, [pad(0, [0]), pad(1)]);
    expect(alone(i, [pad(0), pad(1, [3])])).toBe(false);
    joins(i, [pad(0), pad(1, [0])]);
    expect(alone(i, [pad(0, [3]), pad(1)])).toBe(false);
  });
});

describe('playing', () => {
  const joined = () => { const i = input(); joins(i, [pad(0, [0])]); joins(i, [pad(0, [0]), pad(1, [0])]); return i; };

  it('does not count the button still held from joining', () => {
    const i = joined();
    expect(act(i, [pad(0, [0]), pad(1, [0])]).map(a => a.fire)).toEqual([false, false]);
    act(i, [pad(0), pad(1)]);
    expect(act(i, [pad(0, [0]), pad(1)]).map(a => a.fire)).toEqual([true, false]);
  });

  it('steps once, waits, then repeats while held', () => {
    const i = joined();
    const moved = Array.from({ length: 30 }, () => act(i, [pad(0, [], [1, 0]), pad(1)])[0].dx);
    expect(moved[0]).toBe(1);
    expect(moved.slice(1, 14).every(d => d === 0)).toBe(true);
    expect(moved.slice(14).filter(d => d === 1).length).toBeGreaterThan(2);
  });

  it('moves with the d-pad too', () => {
    expect(act(joined(), [pad(0, [13]), pad(1, [14])]).map(a => [a.dx, a.dy])).toEqual([[0, 1], [-1, 0]]);
  });

  it('aims smoothly: half a push is slower, and no diagonal is faster', () => {
    const i = joined();
    const half = act(i, [pad(0, [], [0.65, 0]), pad(1)])[0];
    expect(half.ax).toBeCloseTo(0.5, 5);
    const cross = act(i, [pad(0, [13, 15]), pad(1)])[0];
    expect(Math.hypot(cross.ax, cross.ay)).toBeCloseTo(1, 5);
    const k = input();
    k.keyDown('Space'); joins(k, []); k.keyDown('KeyD'); k.keyDown('KeyS');
    const keys = act(k, [])[0];
    expect(Math.hypot(keys.ax, keys.ay)).toBeCloseTo(1, 5);
  });

  it('lets one person play both sides on the keyboard', () => {
    const i = input();
    i.keyDown('Space'); i.keyDown('Enter'); joins(i, []);
    i.keyUp('Space'); i.keyUp('Enter'); act(i, []);
    i.keyDown('KeyD'); i.keyDown('ArrowUp'); i.keyDown('Enter');
    expect(act(i, [])).toEqual([{ dx: 1, dy: 0, ax: 1, ay: 0, turn: 0, fire: false }, { dx: 0, dy: -1, ax: 0, ay: -1, turn: 0, fire: true }]);
  });

  it('catches a key tapped between two polls', () => {
    const i = input();
    i.keyDown('Space'); joins(i, []); i.keyUp('Space'); act(i, []);
    i.keyDown('Space'); i.keyUp('Space');
    expect(act(i, [])[0].fire).toBe(true);
    expect(act(i, [])[0].fire).toBe(false);
  });

  it('turns a piece once a press, with the shoulder buttons or keys', () => {
    const i = joined();
    expect(act(i, [pad(0, [5]), pad(1, [4])]).map(a => a.turn)).toEqual([1, -1]);
    expect(act(i, [pad(0, [5]), pad(1, [4])]).map(a => a.turn)).toEqual([0, 0]);
    const k = input();
    k.keyDown('Space'); k.keyDown('Enter'); joins(k, []);
    k.keyDown('KeyQ'); k.keyDown('Period');
    expect(act(k, []).map(a => a.turn)).toEqual([-1, 1]);
    k.keyDown('KeyE'); k.keyDown('Comma');
    expect(act(k, []).map(a => a.turn)).toEqual([1, -1]);
  });

  it('pauses on Start or Esc, once a press', () => {
    const i = joined();
    i.poll([pad(0), pad(1, [9])]); expect(i.pausePressed()).toBe(true);
    i.poll([pad(0), pad(1, [9])]); expect(i.pausePressed()).toBe(false);
    i.keyDown('Escape'); i.poll([pad(0), pad(1)]); expect(i.pausePressed()).toBe(true);
  });

  it('reports a lost pad and lets it come back under a new number', () => {
    const i = joined();
    i.poll([pad(0), null]);
    expect(i.lost()).toEqual([1]);
    joins(i, [pad(0, [0]), null, pad(2)]);
    expect(i.lost()).toEqual([1]); // the other player's pad cannot take it
    joins(i, [pad(0), null, pad(2, [0])]);
    expect(i.lost()).toEqual([]);
    expect(i.slots[1]).toEqual({ kind: 'pad', index: 2 });
  });
});

describe('letting go when the window loses focus', () => {
  it('does not report the controllers as lost', () => {
    const i = input();
    joins(i, [pad(0, [0])]);
    i.letGo();
    expect(i.lost()).toEqual([]);
  });

  it('ignores what is still held until it is released', () => {
    const i = input();
    joins(i, [pad(0, [0])]); act(i, [pad(0, [], [1, 0])]);
    i.keyDown('Enter'); joins(i, [pad(0, [], [1, 0])]); i.keyDown('ArrowLeft');
    i.letGo();
    for (let n = 0; n < 60; n++) expect(act(i, [pad(0, [0], [1, 0])])).toEqual([{ dx: 0, dy: 0, ax: 0, ay: 0, turn: 0, fire: false }, { dx: 0, dy: 0, ax: 0, ay: 0, turn: 0, fire: false }]);
    act(i, [pad(0)]);
    expect(act(i, [pad(0, [0], [1, 0])])[0]).toEqual({ dx: 1, dy: 0, ax: 1, ay: 0, turn: 0, fire: true });
  });
});
