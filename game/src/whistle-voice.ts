// What a flying cannonball sounds like: the voice that follows one ball. whistle.ts picks which balls have one.
import { HIGHEST, ballHeight } from './arc';
import type { Side } from './game/board';
import { TEAM_PITCH, whistleLoudness, whistlePitch } from './whistle';
import { noiseBuffer } from './soundbank';

export type WhistleName = 'A' | 'B' | 'C' | 'before';
/** The whistle in the game: one of the sounds below. play/whistle-sounds.html plays them all. */
export const WHISTLE: WhistleName = 'A';

/** One ball's place in the air: `part` goes from 0, leaving the cannon, to 1, landing. Distance is in squares. */
export interface Flight { side: Side; part: number; distance: number }
/** Hz, loudness, and how many times a second it flutters. */
export interface Tune { pitch: number; loud: number; flutter: number }

const smooth = (from: number, to: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - from) / (to - from))); return t * t * (3 - 2 * t); };
/** 0 on the ground, 1 at the top of the highest arc. */
const high = ({ part, distance }: Flight): number => ballHeight(part, distance) / (HIGHEST + 1);

/** How each one changes along the way. */
export const TUNES: Record<WhistleName, (f: Flight) => Tune> = {
  // Falling shell: hardly there on the way up, then one long falling note that grows until it lands.
  A: f => ({ pitch: TEAM_PITCH[f.side] * 1750 * (420 / 1750) ** smooth(0.3, 1, f.part), loud: whistleLoudness(f.part) * (0.12 + 0.88 * smooth(0.35, 0.8, f.part)), flutter: 0 }),
  // Rushing air: wind with no note. It opens up with height, and rushes in at the end.
  B: f => ({ pitch: TEAM_PITCH[f.side] * (500 + 900 * high(f) + 700 * smooth(0.7, 1, f.part)), loud: whistleLoudness(f.part) * (0.55 + 0.45 * smooth(0.6, 0.95, f.part)), flutter: 0 }),
  // Tumbling iron: a low hollow hum that flutters, faster and faster on the way down.
  C: f => ({ pitch: TEAM_PITCH[f.side] * (300 + 260 * high(f)), loud: whistleLoudness(f.part) * (0.7 + 0.3 * smooth(0.5, 0.9, f.part)), flutter: 7 + 13 * smooth(0.4, 1, f.part) }),
  before: f => ({ pitch: whistlePitch(f.side, f.part, f.distance), loud: whistleLoudness(f.part), flutter: 0 }),
};

/**
 * The parts of each voice: tones at a multiple of the pitch, and air, which is noise round a multiple of the pitch, wider
 * when `q` is lower. `level` makes them about equally loud to the ear.
 */
interface Parts { level: number; tones: [type: OscillatorType, ratio: number, loud: number][]; air: [ratio: number, q: number, loud: number][] }
const PARTS: Record<WhistleName, Parts> = {
  A: { level: 0.16, tones: [['sine', 1, 1], ['triangle', 1.006, 0.45]], air: [[1, 6, 0.9]] },
  B: { level: 0.27, tones: [], air: [[1, 1.4, 2.6], [2.3, 2.5, 1.1]] },
  C: { level: 0.25, tones: [['triangle', 1, 1], ['triangle', 1.49, 0.35], ['sine', 3.02, 0.2]], air: [[2, 2, 1]] },
  // Two voices a hair apart make it shimmer. The second is an octave up and faint.
  before: { level: 0.13, tones: [['triangle', 1, 1], ['sine', 2.01, 0.2]], air: [] },
};

export interface Voice { follow(flight: Flight): void; stop(): void }

/** Starts a silent voice. `follow` moves it along with its ball. */
export function startVoice(ac: BaseAudioContext, out: AudioNode, name: WhistleName, first: Flight): Voice {
  const { level, tones, air } = PARTS[name], tune = TUNES[name], { pitch, flutter } = tune(first);
  const sum = ac.createGain(), pulse = ac.createGain(), sources: AudioScheduledSourceNode[] = [], pitched: [AudioParam, number][] = [];
  sum.gain.value = 0;
  sum.connect(out);
  pulse.connect(sum);
  const loudness = (value: number): GainNode => { const g = ac.createGain(); g.gain.value = value; return g; };
  for (const [type, ratio, loud] of tones) {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.value = pitch * ratio;
    o.connect(loudness(loud)).connect(pulse);
    o.start();
    sources.push(o);
    pitched.push([o.frequency, ratio]);
  }
  for (const [ratio, q, loud] of air) {
    const s = ac.createBufferSource(), band = ac.createBiquadFilter();
    s.buffer = noiseBuffer('white');
    s.loop = true;
    band.type = 'bandpass';
    band.frequency.value = pitch * ratio;
    band.Q.value = q;
    s.connect(band).connect(loudness(loud)).connect(pulse);
    s.start(0, Math.random() * 2.5);
    sources.push(s);
    pitched.push([band.frequency, ratio]);
  }
  let beat: AudioParam | null = null;
  if (flutter) { // it swings between loud and half as loud
    const o = ac.createOscillator();
    o.frequency.value = flutter;
    pulse.gain.value = 0.72;
    o.connect(loudness(0.28)).connect(pulse.gain);
    o.start();
    sources.push(o);
    beat = o.frequency;
  }
  return {
    follow(flight) {
      const now = tune(flight), t = ac.currentTime;
      for (const [param, ratio] of pitched) param.setTargetAtTime(now.pitch * ratio, t, 0.02);
      beat?.setTargetAtTime(now.flutter, t, 0.02);
      sum.gain.setTargetAtTime(now.loud * level, t, 0.02);
    },
    stop() {
      sum.gain.setTargetAtTime(0, ac.currentTime, 0.02);
      for (const s of sources) s.stop(ac.currentTime + 0.15);
    },
  };
}
