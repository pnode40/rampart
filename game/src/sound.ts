// Short sounds made in code, so there are no sound files.
import { audioContext } from './hook';

export class Sound {
  muted = false;
  private audio: { ac: AudioContext; out: GainNode } | null = null;
  private hiss: AudioBuffer | null = null;
  constructor(private volume: number) {}

  /** Browsers allow sound only after a key, click or button press. */
  wake(): void {
    if (!this.audio) {
      const ac = audioContext(), out = ac.createGain();
      out.connect(ac.destination);
      this.audio = { ac, out };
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
  placed(): void { this.tone(170, 55, 0.22, 'triangle', 0.9); this.tone(900, 300, 0.05, 'square', 0.12); }
  refused(): void { this.tone(130, 105, 0.16, 'square', 0.2); }
  tick(): void { this.tone(880, 880, 0.05, 'triangle', 0.3); }
  ready(): void { this.tone(220, 220, 0.18, 'sawtooth', 0.18); this.tone(220, 220, 0.18, 'sawtooth', 0.18, 0.3); }
  battle(): void { this.tone(440, 440, 0.5, 'sawtooth', 0.22); }
  fired(): void { this.noise(900, 0.3, 0.7); this.tone(120, 40, 0.25, 'triangle', 0.7); }
  wallHit(): void { this.noise(3200, 0.45, 0.8); this.tone(90, 35, 0.3, 'triangle', 0.8); }
  groundHit(): void { this.noise(500, 0.18, 0.5); }
  bounce(): void { this.tone(620, 380, 0.09, 'triangle', 0.3); }
  ignite(): void { this.noise(1600, 0.9, 0.6); this.tone(140, 420, 0.5, 'sawtooth', 0.12); }
  turned(): void { this.tone(520, 640, 0.05, 'triangle', 0.25); }
  built(): void { this.tone(210, 90, 0.12, 'triangle', 0.7); this.noise(1400, 0.08, 0.3); }
  safe(): void { [523, 659, 784].forEach((f, i) => this.tone(f, f, 0.22, 'triangle', 0.45, i * 0.09)); }
  regroup(): void { this.tone(330, 330, 0.18, 'triangle', 0.4); this.tone(247, 247, 0.3, 'triangle', 0.4, 0.2); }
  rebuild(): void { this.tone(392, 392, 0.4, 'triangle', 0.45); }
  over(): void { [392, 523, 659, 784].forEach((f, i) => this.tone(f, f, i === 3 ? 0.9 : 0.2, 'sawtooth', 0.2, i * 0.16)); }
  check(): void { this.tone(294, 294, 0.5, 'triangle', 0.5); this.tone(392, 392, 0.6, 'triangle', 0.4, 0.12); }
}
