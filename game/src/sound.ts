// Short sounds made in code, so there are no sound files.
import { audioContext } from './hook';
import { Voices, renderBank, type BankName } from './soundbank';

export class Sound {
  muted = false;
  private audio: { ac: AudioContext; out: GainNode; big: GainNode } | null = null;
  /** The big sounds, once they are made. Until then they are left out. */
  private bank = new Map<BankName, AudioBuffer[]>();
  private voices = new Voices();
  private hiss: AudioBuffer | null = null;
  constructor(private volume: number) { void renderBank().then(bank => { this.bank = bank; }); }

  /** Browsers allow sound only after a key, click or button press. */
  wake(): void {
    if (!this.audio) {
      const ac = audioContext(), out = ac.createGain();
      out.connect(ac.destination);
      // The big sounds go through a limiter, so a volley gets fuller, not harsher. The ticks skip it.
      const big = ac.createGain(), limiter = ac.createDynamicsCompressor();
      limiter.threshold.value = -8;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.15;
      big.connect(limiter).connect(out);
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

  private tone(from: number, to: number, seconds: number, type: OscillatorType, volume: number, delay = 0): void {
    if (!this.audio) return;
    const { ac, out } = this.audio, t = ac.currentTime + delay;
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
  groundHit(): void { this.noise(500, 0.18, 0.5); }
  bounce(): void { this.tone(620, 380, 0.09, 'triangle', 0.3); }
  ignite(): void { this.noise(1600, 0.9, 0.6); this.tone(140, 420, 0.5, 'sawtooth', 0.12); }
  turned(): void { this.tone(520, 640, 0.05, 'triangle', 0.25); }
  built(): void { this.big('stone'); }
  safe(): void { [523, 659, 784].forEach((f, i) => this.tone(f, f, 0.22, 'triangle', 0.45, i * 0.09)); }
  regroup(): void { this.tone(330, 330, 0.18, 'triangle', 0.4); this.tone(247, 247, 0.3, 'triangle', 0.4, 0.2); }
  rebuild(): void { this.tone(392, 392, 0.4, 'triangle', 0.45); }
  over(): void { this.big('won', 0); }
  check(): void { this.tone(294, 294, 0.5, 'triangle', 0.5); this.tone(392, 392, 0.6, 'triangle', 0.4, 0.12); }
}
