// Short sounds made in code, so there are no sound files.
import { audioContext } from './hook';

export class Sound {
  muted = false;
  private audio: { ac: AudioContext; out: GainNode } | null = null;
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
  phaseEnd(): void { this.tone(294, 294, 0.5, 'triangle', 0.5); this.tone(392, 392, 0.6, 'triangle', 0.4, 0.12); }
}
