// The page for choosing a cannon sound. It plays the same sounds, through the same limiter and at the same
// loudness, as the game does.
import config from '../data/config.json';
import { CANNONS, bigBus, render, type CannonName } from './soundbank';

const takes = new Map<CannonName, AudioBuffer[]>();
let audio: { ac: AudioContext; big: AudioNode } | null = null;
let playing: AudioBufferSourceNode[] = [];

function play(name: CannonName, shots: number): void {
  if (!audio) {
    const ac = new AudioContext(), out = ac.createGain();
    out.gain.value = config.volume;
    out.connect(ac.destination);
    audio = { ac, big: bigBus(ac, out) };
  }
  const { ac, big } = audio;
  void ac.resume();
  for (const s of playing) s.stop(); // one choice at a time
  playing = Array.from({ length: shots }, (_, i) => {
    const src = ac.createBufferSource(), gain = ac.createGain(), list = takes.get(name)!;
    src.buffer = list[i % list.length];
    src.playbackRate.value = 1 + (Math.random() * 2 - 1) * 0.05;
    gain.gain.value = shots > 1 ? 0.7 : 1;
    src.connect(gain).connect(big);
    src.start(ac.currentTime + 0.02 + i * 0.22);
    return src;
  });
}

const buttons = [...document.querySelectorAll('button')];
for (const b of buttons) {
  b.disabled = true;
  b.addEventListener('click', () => play((b.dataset.play ?? b.dataset.volley) as CannonName, b.dataset.volley ? 6 : 1));
}
for (const name of Object.keys(CANNONS) as CannonName[]) takes.set(name, await Promise.all(Array.from({ length: CANNONS[name].variants }, () => render(CANNONS[name]))));
for (const b of buttons) b.disabled = false;
document.getElementById('status')!.textContent = 'Listen on the laptop you play on, at your usual volume. Then tell Claude A, B or C.';
