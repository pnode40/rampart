// Short sounds made in code, so there are no sound files.
import type { Ball } from './game/match';
import type { Whistle } from './whistle';
import { audioContext } from './hook';
import { Voices, hitPitch, renderBank, type BankName } from './soundbank';
import { bigBus } from './soundbank';

const WHISTLE = 0.13; // how loud one is, next to the cannon's 0.8

export class Sound {
  muted = false;
  private audio: { ac: AudioContext; out: GainNode; big: GainNode } | null = null;
  /** The big sounds, once they are made. Until then they are left out. */
  private bank = new Map<BankName, AudioBuffer[]>();
  private voices = new Voices();
  private hiss: AudioBuffer | null = null;
  private whistling = new Map<Ball, { pitch: AudioParam[]; loud: GainNode; stop(): void }>();
  constructor(private volume: number) { void renderBank().then(bank => { this.bank = bank; }); }

  /** Browsers allow sound only after a key, click or button press. */
  wake(): void {
    if (!this.audio) {
      const ac = audioContext(), out = ac.createGain();
      out.connect(ac.destination);
      // The big sounds go through a limiter, so a volley gets fuller, not harsher. The ticks skip it.
      const big = bigBus(ac, out);
      this.audio = { ac, out, big };
      this.setMuted(this.muted);
    }
    if (this.audio.ac.state === 'suspended') void this.audio.ac.resume();
  }

  /** True while the browser is still holding the sound back. */
  get waiting(): boolean { return this.audio?.ac.state === 'suspended'; }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.audio) this.audio.out.gain.value = muted ? 0 : this.volume;
  }

  /** Plays one of the big sounds, a little different each time. */
  private big(name: BankName, vary = 0.05): void {
    const takes = this.bank.get(name);
    if (!this.audio || !takes) return;
    const { ac, big } = this.audio, loud = this.voices.ask(name, ac.currentTime);
    if (!loud) return;
    const src = ac.createBufferSource(), gain = ac.createGain();
    src.buffer = takes[Math.floor(Math.random() * takes.length)];
    src.playbackRate.value = 1 + (Math.random() * 2 - 1) * vary;
    gain.gain.value = loud;
    src.connect(gain).connect(big);
    src.start();
  }

  /** A burst of filtered noise: a bang when low, a crack when high. */
  private noise(cutoff: number, seconds: number, volume: number): void {
    if (!this.audio) return;
    const { ac, out } = this.audio, t = ac.currentTime;
    if (!this.hiss) {
      this.hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const data = this.hiss.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const src = ac.createBufferSource(), filter = ac.createBiquadFilter(), gain = ac.createGain();
    src.buffer = this.hiss;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, t);
    filter.frequency.exponentialRampToValueAtTime(cutoff / 5, t + seconds);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    src.connect(filter).connect(gain).connect(out);
    src.start(t);
    src.stop(t + seconds);
  }

  /** A note that slides from one pitch to another. The deep ones go to `big`, through the limiter. */
  private tone(from: number, to: number, seconds: number, type: OscillatorType, volume: number, delay = 0, bus: 'out' | 'big' = 'out'): void {
    if (!this.audio) return;
    const { ac } = this.audio, out = this.audio[bus], t = ac.currentTime + delay;
    const osc = ac.createOscillator(), gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + seconds);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + seconds);
  }

  /** Keeps one whistle going for each ball in the list and ends the others. Called for every picture, so it follows the balls. */
  whistle(list: readonly Whistle[]): void {
    if (!this.audio) return;
    const { ac, out } = this.audio, t = ac.currentTime;
    for (const [ball, w] of this.whistling) {
      if (list.some(l => l.ball === ball)) continue;
      w.stop();
      this.whistling.delete(ball);
    }
    for (const { ball, pitch, loud } of list) {
      let w = this.whistling.get(ball);
      if (!w) {
        // Two voices a hair apart make it shimmer. The second is an octave up and faint.
        const sum = ac.createGain(), voices = [1, 2.01].map((ratio, i) => {
          const osc = ac.createOscillator(), part = ac.createGain();
          osc.type = i ? 'sine' : 'triangle';
          osc.frequency.value = pitch * ratio;
          part.gain.value = i ? 0.2 : 1;
          osc.connect(part).connect(sum);
          osc.start();
          return osc;
        });
        sum.gain.value = 0;
        sum.connect(out);
        w = { pitch: voices.map(v => v.frequency), loud: sum, stop: () => {
          sum.gain.setTargetAtTime(0, ac.currentTime, 0.02);
          for (const v of voices) v.stop(ac.currentTime + 0.15);
        } };
        this.whistling.set(ball, w);
      }
      w.pitch.forEach((p, i) => p.setTargetAtTime(pitch * (i ? 2.01 : 1), t, 0.02));
      w.loud.gain.setTargetAtTime(loud * WHISTLE, t, 0.02);
    }
  }

  join(): void { this.tone(330, 330, 0.12, 'triangle', 0.5); this.tone(495, 495, 0.2, 'triangle', 0.5, 0.1); }
  placed(): void { this.big('mount'); }
  refused(): void { this.tone(130, 105, 0.16, 'square', 0.2); }
  /** The last seconds. The big sounds dip for a moment, so a tick is never lost under them. */
  tick(): void {
    if (this.audio) {
      const { ac, big } = this.audio, t = ac.currentTime;
      big.gain.cancelScheduledValues(t);
      big.gain.setTargetAtTime(0.3, t, 0.01);
      big.gain.setTargetAtTime(1, t + 0.12, 0.06);
    }
    this.tone(880, 880, 0.07, 'triangle', 0.45);
  }
  ready(): void { this.big('horn', 0); }
  battle(): void { this.big('drums', 0); }
  fired(): void { this.big('cannon'); }
  wallHit(): void { this.big('wall'); }
  /** A hit on open ground: a thud with a knock that is higher each time, up to the fire. `hit` is 0 on ground already on fire. */
  groundHit(hit: number, hitsToFire: number): void {
    const pitch = hitPitch(hit, hitsToFire);
    this.tone(pitch, pitch * 0.72, 0.16, 'triangle', 0.24);
    this.noise(500 * pitch / 220, 0.18, 0.45);
  }
  bounce(): void { this.tone(620, 380, 0.09, 'triangle', 0.3); }
  /** The last hit: a deep thump, with a harder knock on top for small speakers, then the flames catch. */
  ignite(): void {
    this.tone(120, 36, 0.6, 'sine', 0.36, 0, 'big');
    this.tone(210, 70, 0.22, 'triangle', 0.22, 0, 'big');
    this.noise(1600, 0.9, 0.6);
    this.tone(140, 420, 0.5, 'sawtooth', 0.12, 0.06);
  }
  turned(): void { this.tone(520, 640, 0.05, 'triangle', 0.25); }
  built(): void { this.big('stone'); }
  safe(): void { [523, 659, 784].forEach((f, i) => this.tone(f, f, 0.22, 'triangle', 0.45, i * 0.09)); }
  regroup(): void { this.tone(330, 330, 0.18, 'triangle', 0.4); this.tone(247, 247, 0.3, 'triangle', 0.4, 0.2); }
  rebuild(): void { this.tone(392, 392, 0.4, 'triangle', 0.45); }
  over(): void { this.big('won', 0); }
  check(): void { this.tone(294, 294, 0.5, 'triangle', 0.5); this.tone(392, 392, 0.6, 'triangle', 0.4, 0.12); }
}
