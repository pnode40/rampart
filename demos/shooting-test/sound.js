// Cannon and wall hit are the owner's picks from the main game. The flight, the collapse and the wind are new.
import { CANNONS, WALLS, noiseBuffer, render } from '../../game/src/soundbank.ts';
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export class Sound {
  async start() {
    const ac = this.ac = new AudioContext(); ac.resume(); const press = ac.createDynamicsCompressor(); press.threshold.value = -14; press.ratio.value = 5; this.out = ac.createGain(); this.out.gain.value = .9; this.out.connect(press).connect(ac.destination);
    [this.boom, this.hitA, this.hitB] = await Promise.all([render(CANNONS.A), render(WALLS.A), render(WALLS.A)]);
    const w = ac.createBufferSource(), f = ac.createBiquadFilter(); w.buffer = noiseBuffer('pink'); w.loop = true; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = .6; this.breeze = ac.createGain(); this.breeze.gain.value = 0; this.breezeTone = f.frequency; w.connect(f).connect(this.breeze).connect(this.out); w.start();
  }
  mute(on) { if (this.ac) this.out.gain.setTargetAtTime(on ? 0 : .9, this.ac.currentTime, .03); }
  play(buffer, loud, rate = 1, pan = 0, wait = 0) { if (!this.ac) return; const s = this.ac.createBufferSource(), g = this.ac.createGain(), p = this.ac.createStereoPanner(); s.buffer = buffer; s.playbackRate.value = rate; g.gain.value = loud; p.pan.value = Math.max(-.8, Math.min(.8, pan)); s.connect(g).connect(p).connect(this.out); s.start(this.ac.currentTime + wait); }
  fire(pan) { this.play(this.boom, 1, .95 + Math.random() * .08, pan); }
  hit(pan, near) { this.play(Math.random() < .5 ? this.hitA : this.hitB, near ? 1.15 : .85, .78 + Math.random() * .12, pan); }
  miss(pan) { this.play(this.hitA, .35, .5, pan); }
  /** A long rumble with stones clattering down in it. */
  collapse(pan, bricks) {
    if (!this.ac) return; const ac = this.ac, t = ac.currentTime + .1, big = Math.min(1, bricks / 700), long = 2 + 2.2 * big, p = ac.createStereoPanner(); p.pan.value = pan * .7; p.connect(this.out);
    const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = noiseBuffer('brown'); n.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(110, t + long); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.9 * (.5 + .5 * big), t + .5); g.gain.setTargetAtTime(0, t + long * .45, long / 5); n.connect(f).connect(g).connect(p); n.start(t); n.stop(t + long * 1.6);
    for (let i = 0; i < 30 + 50 * big; i++) { const at = t + .25 + long * Math.pow(Math.random(), .8), s = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noiseBuffer('white'); b.type = 'bandpass'; b.frequency.value = 350 + Math.random() * 1500; b.Q.value = 5; v.gain.setValueAtTime(.05 + Math.random() * .3, at); v.gain.exponentialRampToValueAtTime(.001, at + .05 + Math.random() * .09); s.connect(b).connect(v).connect(p); s.start(at, Math.random() * 2.5); s.stop(at + .16); }
  }
  /** One ball's voice: it climbs in pitch, goes quiet at the top, then falls and swells until it lands. */
  flight() {
    if (!this.ac) return { follow() {}, stop() {} }; const ac = this.ac, g = ac.createGain(), p = ac.createStereoPanner(), made = [], tuned = []; g.gain.value = 0; g.connect(p).connect(this.out);
    for (const [type, ratio, loud] of [['sine', 1, 1], ['triangle', 1.006, .4]]) { const o = ac.createOscillator(), v = ac.createGain(); o.type = type; v.gain.value = loud; o.frequency.value = 450; o.connect(v).connect(g); o.start(); made.push(o); tuned.push([o.frequency, ratio]); }
    { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noiseBuffer('white'); s.loop = true; f.type = 'bandpass'; f.Q.value = 3; v.gain.value = 1.3; s.connect(f).connect(v).connect(g); s.start(0, Math.random() * 2); made.push(s); tuned.push([f.frequency, 1.2]); }
    return { follow(part, pan) { const t = ac.currentTime, hz = part < .45 ? 450 * (1300 / 450) ** sm(0, .45, part) : 1300 * (340 / 1300) ** sm(.45, 1, part), loud = .045 * (1 - sm(0, .42, part)) + .012 + .15 * sm(.55, .98, part) ** 1.6; for (const [f, r] of tuned) f.setTargetAtTime(hz * r, t, .03); g.gain.setTargetAtTime(loud, t, .04); p.pan.setTargetAtTime(Math.max(-.8, Math.min(.8, pan)), t, .05); },
      stop() { const t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .02); for (const s of made) s.stop(t + .2); } };
  }
  wind(force) { if (!this.ac) return; const t = this.ac.currentTime; this.breeze.gain.setTargetAtTime(.02 + force * .11, t, .4); this.breezeTone.setTargetAtTime(330 + force * 260, t, .4); }
}
