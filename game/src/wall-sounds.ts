// The page for choosing what a wall sounds like when a ball breaks it. It uses the game's own sound code, so the
// loudness and the mix with cannons and whistles are those of a match.
import config from '../data/config.json';
import { Sound } from './sound';
import { WALLS, render, type WallName } from './soundbank';
import { volleys } from './volley';

const sound = new Sound(config.volume), play = volleys(sound), takes = new Map<WallName, AudioBuffer[]>();
const buttons = [...document.querySelectorAll('button')];
for (const b of buttons) {
  b.disabled = true;
  b.addEventListener('click', () => {
    const name = (b.dataset.play ?? b.dataset.volley) as WallName;
    sound.wake();
    play(null);
    sound.swap('wall', WALLS[name], takes.get(name)!);
    if (b.dataset.volley) play({ shots: 6, apart: 0.35, bangs: true, landIn: 1.4 });
    else sound.wallHit();
  });
}
await sound.made;
for (const name of Object.keys(WALLS) as WallName[]) takes.set(name, await Promise.all(Array.from({ length: WALLS[name].variants }, () => render(WALLS[name]))));
for (const b of buttons) b.disabled = false;
document.getElementById('status')!.textContent = 'Play is one wall breaking. Six shots is six of them, with cannons firing and balls whistling in, as in a battle. Listen on the PC you play on, then tell Claude A, B or C.';
