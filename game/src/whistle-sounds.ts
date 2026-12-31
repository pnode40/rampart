// The page for choosing the whistle of a flying cannonball. It uses the game's own sound code, so it sounds the
// same as in a match: the same flight times, loudness and limit on whistles at once.
import config from '../data/config.json';
import { Sound } from './sound';
import { volleys } from './volley';
import type { WhistleName } from './whistle-voice';

const sound = new Sound(config.volume), play = volleys(sound);
const buttons = [...document.querySelectorAll('button')];
for (const b of buttons) {
  b.disabled = true;
  b.addEventListener('click', () => {
    sound.wake();
    play(null);
    sound.whistleName = (b.dataset.play ?? b.dataset.volley) as WhistleName;
    play(b.dataset.volley ? { shots: 6, apart: 0.35, bangs: true } : { shots: 1, apart: 0, bangs: false });
  });
}
await sound.made;
for (const b of buttons) b.disabled = false;
document.getElementById('status')!.textContent = 'Play is one ball on its own. Six shots adds the cannons and wall hits, as in a battle. Listen on the PC you play on, then tell Claude A, B or C.';
