// The big sounds: cannon, wall hit, stone set down, cannon placed, horn, drums and victory.
// Each is made in code once, when the page loads, and then played back, so many shots at once stay cheap.
// Adapted from castle-defense (work/game/audio-synth.js and audio.js), commit 24801b3.
// https://github.com/rupertgermann/castle-defense
// Copyright (c) 2026 Rupert Germann, MIT license: see LICENSE-castle-defense.txt.
// Changed here: TypeScript, only seven sounds, shorter tails so a battle does not turn to mud, a shorter horn, and new cannons.

const RATE = 48000;
type Ctx = BaseAudioContext;
type Kind = 'white' | 'pink' | 'brown';
const rand = (a: number, b: number): number => a + Math.random() * (b - a); // sound only, never the rules

const noises = new Map<Kind, AudioBuffer>();
export function noiseBuffer(kind: Kind): AudioBuffer {
  const made = noises.get(kind);
  if (made) return made;
  const length = RATE * 3, buffer = new AudioBuffer({ length, sampleRate: RATE, numberOfChannels: 1 }), d = buffer.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, last = 0;
  for (let i = 0; i < length; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'pink') {
      b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913;
      d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
    } else if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
  }
  noises.set(kind, buffer);
  return buffer;
}

const chain = (...nodes: AudioNode[]): void => { for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]); };
function osc(c: Ctx, type: OscillatorType, from: number, t: number, seconds: number): OscillatorNode {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.start(t);
  o.stop(t + seconds);
  return o;
}
function filter(c: Ctx, type: BiquadFilterType, frequency: number, q = 0.7): BiquadFilterNode {
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = frequency;
  f.Q.value = q;
  return f;
}
function gain(c: Ctx, value = 0): GainNode { const g = c.createGain(); g.gain.value = value; return g; }
function noise(c: Ctx, t: number, seconds: number, kind: Kind = 'white'): AudioBufferSourceNode {
  const s = c.createBufferSource();
  s.buffer = noiseBuffer(kind);
  s.loop = true;
  s.start(t, Math.random() * 2.5);
  s.stop(t + seconds);
  return s;
}
/** Up fast, then a fall that is almost silent after `decay` seconds. */
function hit(p: AudioParam, t: number, peak: number, attack: number, decay: number): void {
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + attack);
  p.setTargetAtTime(0, t + attack, decay / 4.6);
}
function thump(c: Ctx, o: AudioNode, t: number, from: number, to: number, g: number, decay: number, drop = 0.08): void {
  const s = osc(c, 'sine', from, t, decay + 0.1), a = gain(c);
  s.frequency.exponentialRampToValueAtTime(to, t + drop);
  hit(a.gain, t, g, 0.002, decay);
  chain(s, a, o);
}
function burst(c: Ctx, o: AudioNode, t: number, type: BiquadFilterType, f: number, q: number, g: number, decay: number, attack = 0.001, kind: Kind = 'white'): void {
  const a = gain(c);
  hit(a.gain, t, g, attack, decay);
  chain(noise(c, t, attack + decay + 0.05, kind), filter(c, type, f, q), a, o);
}
/** Noise whose tone falls from bright to dull: the body of a blast. */
function blast(c: Ctx, o: AudioNode, from: number, to: number, fall: number, g: number, decay: number): void {
  const lp = filter(c, 'lowpass', from, 0.8), a = gain(c);
  lp.frequency.setValueAtTime(from, 0);
  lp.frequency.exponentialRampToValueAtTime(to, fall);
  hit(a.gain, 0, g, 0.002, decay);
  chain(noise(c, 0, decay + 0.15), lp, a, o);
}
function drum(c: Ctx, o: AudioNode, t: number, f: number, g: number, decay: number, skin = 0.35): void {
  thump(c, o, t, f * 2.2, f, g, decay, 0.05);
  burst(c, o, t, 'lowpass', f * 14, 0.8, g * skin, 0.09);
}
interface Brass { attack?: number; bright?: number; vib?: number; detune?: number; sub?: number; fall?: number; rel?: number }
function brass(c: Ctx, o: AudioNode, t: number, f: number, seconds: number, g: number, more: Brass = {}): void {
  const { attack = 0.05, bright = 2400, vib = 5.5, detune = 8, sub = 0, fall = 0, rel = 0.22 } = more;
  const end = t + seconds + rel + 0.05, env = gain(c), lp = filter(c, 'lowpass', f * 1.3, 1.6), wobble = gain(c);
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(g, t + attack);
  env.gain.linearRampToValueAtTime(g, t + seconds);
  env.gain.linearRampToValueAtTime(0, t + seconds + rel);
  lp.frequency.setValueAtTime(f * 1.3, t);
  lp.frequency.exponentialRampToValueAtTime(bright, t + attack + 0.04);
  lp.frequency.exponentialRampToValueAtTime(bright * 0.6, t + seconds);
  lp.frequency.exponentialRampToValueAtTime(f * 1.1, t + seconds + rel);
  wobble.gain.setValueAtTime(0, t);
  wobble.gain.linearRampToValueAtTime(f * 0.007, t + Math.min(0.8, seconds * 0.8));
  if (vib) chain(osc(c, 'sine', vib, t, end - t), wobble);
  const voice = (type: OscillatorType, pitch: number, cents: number, loud: number): void => {
    const s = osc(c, type, pitch * 0.94, t, end - t);
    s.detune.value = cents;
    s.frequency.exponentialRampToValueAtTime(pitch, t + 0.07);
    if (fall) { s.frequency.setValueAtTime(pitch, t + seconds); s.frequency.exponentialRampToValueAtTime(pitch * fall, t + seconds + rel); }
    if (vib) wobble.connect(s.frequency);
    chain(s, gain(c, loud), lp);
  };
  for (const d of [-detune, 0, detune]) voice('sawtooth', f, d + rand(-2, 2), 0.33);
  if (sub) voice('triangle', f / 2, 0, sub);
  chain(lp, env, o);
}
/** A block set down on stone, with grit. */
function stone(c: Ctx, o: AudioNode): void {
  thump(c, o, 0, 92, 48, 0.8, 0.28, 0.1);
  burst(c, o, 0, 'lowpass', 500, 0.8, 1, 0.16);
  burst(c, o, 0, 'bandpass', 1400, 0.8, 0.3, 0.1);
  burst(c, o, 0.01, 'bandpass', 600, 0.9, 0.2, 0.3, 0.1, 'pink');
}

export type BankName = 'cannon' | 'wall' | 'stone' | 'mount' | 'horn' | 'drums' | 'won';
/** `loud` is the peak, 0 to 1. `most` is how many may play at once, `gap` the least seconds between two. */
export interface Recipe { seconds: number; loud: number; variants: number; most: number; gap: number; make(c: Ctx, o: AudioNode): void }

/** Overdrive. It adds higher tones to a deep one, and those are what a small laptop speaker can play. */
function drive(c: Ctx, amount: number): WaveShaperNode {
  const w = c.createWaveShaper(), curve = new Float32Array(1025);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 512 - 1) * amount);
  w.curve = curve;
  w.oversample = '2x';
  return w;
}
/** A deep tone sliding down, overdriven into a growl. `top` is where its higher tones are cut off. */
function growl(c: Ctx, o: AudioNode, from: number, to: number, slide: number, amount: number, top: number, g: number, decay: number): void {
  const a = gain(c), sum = gain(c, 1);
  hit(a.gain, 0, g, 0.004, decay);
  for (const [type, ratio, loud] of [['sine', 1, 0.7], ['triangle', 1.51, 0.4]] as const) {
    const s = osc(c, type, from * ratio, 0, decay * 1.8);
    s.frequency.exponentialRampToValueAtTime(to * ratio, slide);
    chain(s, gain(c, loud), sum);
  }
  chain(sum, drive(c, amount), filter(c, 'lowpass', top), a, o);
}
/** Thunder rolling away: noise that swells and sinks at random while it dies out. */
function rolling(c: Ctx, o: AudioNode, f: number, g: number, seconds: number): void {
  const a = gain(c), lp = filter(c, 'lowpass', f * 3);
  a.gain.setValueAtTime(0, 0);
  for (let t = 0.05; t < seconds; t += rand(0.07, 0.16)) a.gain.linearRampToValueAtTime(g * rand(0.45, 1) * (1 - t / seconds) ** 1.3, t);
  a.gain.linearRampToValueAtTime(0, seconds);
  lp.frequency.setValueAtTime(f * 3, 0);
  lp.frequency.exponentialRampToValueAtTime(f, seconds);
  chain(noise(c, 0, seconds + 0.02, 'pink'), filter(c, 'highpass', 90), lp, a, o);
}

export type CannonName = 'A' | 'B' | 'C' | 'before';
/** The cannon in the game: one of the sounds below. */
export const CANNON: CannonName = 'A';
/** Three cannons to choose from, and the one from before. play/cannon-sounds.html plays them all. */
export const CANNONS: Record<CannonName, Recipe> = {
  // Rolling thunder: a crack, a deep growl, and a long uneven rumble.
  A: { seconds: 2, loud: 0.85, variants: 3, most: 6, gap: 0.05, make(c, o) {
    burst(c, o, 0, 'highpass', 1400, 0.7, 0.7, 0.07);
    blast(c, o, 3200, 260, 0.35, 0.9, 0.7);
    thump(c, o, 0, rand(74, 84), 34, 0.9, 0.7, 0.3);
    growl(c, o, rand(125, 140), 52, 0.5, 5, 700, 0.55, 1.3);
    rolling(c, o, 260, 1.5, 1.95);
  } },
  // Siege gun: the hardest punch, tight and heavy, with a steady tail.
  B: { seconds: 1.95, loud: 0.85, variants: 3, most: 6, gap: 0.05, make(c, o) {
    burst(c, o, 0, 'highpass', 900, 0.7, 0.9, 0.05);
    blast(c, o, 2400, 320, 0.2, 1, 0.45);
    thump(c, o, 0, 190, 70, 0.8, 0.25, 0.06);
    growl(c, o, rand(98, 108), 44, 0.35, 9, 520, 0.85, 1.5);
    burst(c, o, 0.03, 'lowpass', 480, 0.7, 1.1, 2.7, 0.05, 'pink');
  } },
  // Across the valley: one boom that comes back off the hills three times, each duller.
  C: { seconds: 2.1, loud: 0.85, variants: 3, most: 6, gap: 0.05, make(c, o) {
    const shot = gain(c, 1);
    shot.connect(o);
    burst(c, shot, 0, 'highpass', 1200, 0.7, 0.8, 0.07);
    blast(c, shot, 3600, 240, 0.4, 0.95, 0.6);
    thump(c, shot, 0, rand(66, 74), 32, 0.9, 0.6, 0.3);
    growl(c, shot, rand(115, 128), 50, 0.4, 6, 620, 0.6, 0.8);
    for (const [late, back, dull] of [[0.31, 0.5, 1100], [0.68, 0.34, 750], [1.12, 0.22, 520]] as const) {
      const wait = c.createDelay(2);
      wait.delayTime.value = late * rand(0.94, 1.06);
      chain(shot, wait, filter(c, 'lowpass', dull), gain(c, back), o);
    }
    rolling(c, o, 200, 0.6, 2);
  } },
  before: { seconds: 1.4, loud: 0.8, variants: 3, most: 4, gap: 0.05, make(c, o) {
    burst(c, o, 0, 'highpass', 1200, 0.7, 1, 0.09);
    blast(c, o, 4200, 170, 0.5, 0.95, 0.7);
    thump(c, o, 0, rand(62, 72), 30, 1.1, 0.6, 0.35);
    thump(c, o, 0, 150, 60, 0.55, 0.16);
    burst(c, o, 0.02, 'lowpass', 240, 0.7, 0.5, 1.2, 0.06, 'brown');
  } },
};

/**
 * Broken stone coming down: single stones that knock and tick, thinning out, over a faint slide of grit.
 * `low` and `high` are the pitches of the stones in Hz: lower ones sound bigger.
 */
function crumble(c: Ctx, o: AudioNode, start: number, seconds: number, stones: number, low: number, high: number, g: number): void {
  for (let i = 0; i < stones; i++) {
    const late = Math.random() ** 1.7, t = start + late * seconds, f = low * (high / low) ** Math.random(), loud = g * rand(0.35, 1) * (1 - 0.8 * late);
    burst(c, o, t, 'bandpass', f, rand(2, 5), loud * 1.6, rand(0.03, 0.08));
    if (i % 3 === 0) thump(c, o, t, f * 0.3, f * 0.2, loud * 0.5, 0.07, 0.03);
  }
  const grit = gain(c), end = start + seconds;
  grit.gain.setValueAtTime(0, start);
  for (let t = start + 0.04; t < end; t += rand(0.03, 0.09)) grit.gain.linearRampToValueAtTime(g * rand(0.1, 0.5) * (1 - (t - start) / seconds), t);
  grit.gain.linearRampToValueAtTime(0, end);
  chain(noise(c, start, seconds + 0.02, 'pink'), filter(c, 'bandpass', Math.sqrt(low * high), 0.6), grit, o);
}

export type WallName = 'A' | 'B' | 'C' | 'before';
/** A ball breaking a wall, in the game: one of the sounds below. */
export const WALL: WallName = 'before';
/** Three explosions to choose from, and the one from before. play/wall-sounds.html plays them all. */
export const WALLS: Record<WallName, Recipe> = {
  // Powder blast: a sharp crack and a full, round explosion, then a light patter of stones.
  A: { seconds: 1.6, loud: 0.85, variants: 3, most: 6, gap: 0.05, make(c, o) {
    burst(c, o, 0, 'highpass', 1500, 0.7, 0.8, 0.05);
    blast(c, o, 5200, 220, 0.3, 1, 0.55);
    thump(c, o, 0, rand(92, 104), 36, 0.9, 0.5, 0.2);
    growl(c, o, rand(108, 122), 44, 0.3, 6, 850, 0.55, 0.6);
    crumble(c, o, 0.24, 1.1, 26, 800, 3200, 0.34);
  } },
  // Stone burst: short, dry and hard, more rock than powder, then a longer trickle.
  B: { seconds: 1.6, loud: 1, variants: 3, most: 6, gap: 0.05, make(c, o) {
    burst(c, o, 0, 'highpass', 2400, 0.7, 0.6, 0.04);
    burst(c, o, 0, 'bandpass', 1100, 0.8, 1, 0.13);
    burst(c, o, rand(0.05, 0.08), 'bandpass', rand(600, 800), 1, 0.9, 0.12);
    blast(c, o, 3000, 340, 0.15, 0.8, 0.28);
    thump(c, o, 0, 165, 66, 0.9, 0.22, 0.05);
    crumble(c, o, 0.14, 1.3, 42, 900, 4200, 0.24);
  } },
  // Deep boom: a heavy, slow explosion you feel first, then big pieces sliding down.
  C: { seconds: 1.6, loud: 0.85, variants: 3, most: 6, gap: 0.05, make(c, o) {
    burst(c, o, 0, 'highpass', 900, 0.7, 0.35, 0.05);
    blast(c, o, 1700, 150, 0.5, 0.9, 0.85);
    thump(c, o, 0, rand(62, 70), 27, 1, 0.9, 0.3);
    growl(c, o, rand(84, 94), 34, 0.5, 8, 520, 0.75, 0.95);
    crumble(c, o, 0.42, 1.1, 18, 420, 1700, 0.24);
  } },
  before: { seconds: 1.6, loud: 0.85, variants: 3, most: 4, gap: 0.05, make(c, o) {
    burst(c, o, 0, 'highpass', 900, 0.7, 1, 0.12);
    blast(c, o, 3600, 130, 0.6, 1, 0.8);
    thump(c, o, 0, rand(55, 62), 26, 1.2, 0.8, 0.4);
    // Bits of stone falling back down.
    const bits = gain(c);
    chain(noise(c, 0.05, 1.3), filter(c, 'bandpass', 1900, 0.8), bits, o);
    bits.gain.setValueAtTime(0, 0);
    const times = Array.from({ length: 22 }, () => 0.08 + Math.random() ** 1.6 * 1.1).sort((a, b) => a - b);
    for (const t of times) { bits.gain.setValueAtTime(rand(0.1, 0.45) * (1.3 - t), t); bits.gain.setTargetAtTime(0, t, 0.007); }
  } },
};

export const RECIPES: Record<BankName, Recipe> = {
  cannon: CANNONS[CANNON],
  wall: WALLS[WALL],
  stone: { seconds: 0.45, loud: 0.6, variants: 3, most: 3, gap: 0.04, make: stone },
  mount: { seconds: 1.2, loud: 0.6, variants: 2, most: 3, gap: 0.04, make(c, o) { // stone, then three hammer taps
    stone(c, o);
    [0.32, 0.54, 0.76].forEach((at, i) => {
      const t = at + rand(-0.02, 0.02), g = 0.4 + i * 0.12, f = rand(1450, 1650);
      [1, 2.7, 4.1].forEach((ratio, k) => {
        const s = osc(c, 'sine', f * ratio, t, 0.2), a = gain(c);
        hit(a.gain, t, g * [0.5, 0.3, 0.15][k], 0.001, [0.12, 0.08, 0.05][k]);
        chain(s, a, o);
      });
      burst(c, o, t, 'bandpass', 800, 3, g, 0.04);
    });
  } },
  horn: { seconds: 2, loud: 0.6, variants: 1, most: 1, gap: 0.5, make(c, o) {
    brass(c, o, 0.02, 110, 1.2, 1, { attack: 0.3, bright: 1300, vib: 4.6, detune: 10, sub: 0.45, fall: 0.9, rel: 0.6 });
  } },
  drums: { seconds: 1.8, loud: 0.65, variants: 1, most: 1, gap: 0.5, make(c, o) {
    for (const [t, g] of [[0, 1], [0.42, 0.7], [0.84, 0.9], [1.05, 0.6]]) drum(c, o, t, 58, g, 0.55);
    for (const t of [0.21, 0.63]) drum(c, o, t, 110, 0.3, 0.25, 0.5);
  } },
  won: { seconds: 4.4, loud: 0.7, variants: 1, most: 1, gap: 1, make(c, o) {
    const n = (t: number, f: number, seconds: number, g = 0.8): void => brass(c, o, t, f, seconds, g, { vib: seconds > 0.4 ? 5.5 : 0 });
    n(0, 293.7, 0.11); n(0.14, 293.7, 0.11); n(0.28, 293.7, 0.11); n(0.42, 440, 0.45);
    n(0.95, 370, 0.11); n(1.09, 392, 0.11); n(1.23, 440, 0.3);
    for (const [f, g] of [[587.3, 0.9], [440, 0.5], [370, 0.45], [293.7, 0.5], [146.8, 0.5]]) n(1.6, f, 2.2, g);
    for (let i = 0; i < 8; i++) drum(c, o, 1.12 + i * 0.06, 73, 0.25 + i * 0.06, 0.3);
    drum(c, o, 1.6, 73, 1, 1.2);
    burst(c, o, 1.6, 'highpass', 5000, 0.7, 0.25, 2.2, 0.01);
  } },
};

/** Makes one sound and sets its loudest point to the recipe's level. */
export async function render(recipe: Recipe): Promise<AudioBuffer> {
  const c = new OfflineAudioContext(1, Math.ceil(recipe.seconds * RATE), RATE), out = gain(c, 1);
  out.connect(c.destination);
  recipe.make(c, out);
  const buffer = await c.startRendering(), d = buffer.getChannelData(0), fade = RATE * 0.05;
  let peak = 1e-9;
  for (const v of d) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < d.length; i++) d[i] *= (recipe.loud / peak) * Math.min(1, (d.length - i) / fade);
  return buffer;
}
export async function renderBank(): Promise<Map<BankName, AudioBuffer[]>> {
  const bank = new Map<BankName, AudioBuffer[]>();
  for (const name of Object.keys(RECIPES) as BankName[]) {
    bank.set(name, await Promise.all(Array.from({ length: RECIPES[name].variants }, () => render(RECIPES[name]))));
  }
  return bank;
}

/** The pitch of a hit on open ground, in Hz. It climbs towards the fire, so players can hear how close one is. Hit 0 is ground already on fire. */
export const hitPitch = (hit: number, hitsToFire: number): number => 220 * 2 ** ((Math.min(hit, hitsToFire) - 1) / Math.max(1, hitsToFire - 1));

/** Keeps a volley from piling up: a cap on each sound, a short gap between two, and quieter when many come together. */
export class Voices {
  private ends = new Map<BankName, number[]>();
  private starts = new Map<BankName, number[]>();
  /** How loud to play it, or 0 to leave it out. */
  ask(name: BankName, now: number): number {
    const { most, gap, seconds } = RECIPES[name];
    const ends = (this.ends.get(name) ?? []).filter(t => t > now), starts = (this.starts.get(name) ?? []).filter(t => now - t < 0.3);
    if (ends.length >= most || (starts.length && now - starts[starts.length - 1] < gap)) return 0;
    this.ends.set(name, [...ends, now + seconds]);
    this.starts.set(name, [...starts, now]);
    return 1 / Math.sqrt(starts.length + 1);
  }
}

/** Where the big sounds go in: a limiter, so a volley gets fuller, not harsher. */
export function bigBus(ac: AudioContext, out: AudioNode): GainNode {
  const big = ac.createGain(), limiter = ac.createDynamicsCompressor();
  limiter.threshold.value = -8;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.15;
  big.connect(limiter).connect(out);
  return big;
}
