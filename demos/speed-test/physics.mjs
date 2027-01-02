// node physics.mjs: cost of the physics alone for one player, no drawing. Times are for the computer it runs on.
import * as THREE from 'three'; import RAPIER from '@dimforge/rapier3d-simd-compat'; import { Siege } from './siege.js';
await RAPIER.init(); const from = new THREE.Vector3(1.2, 3.1, 67.3), at = (l, k) => [...l].sort((a, b) => a - b)[Math.floor(l.length * k)];
for (const [size, cap] of [['small', 200], ['big', 200], ['big', 600], ['huge', 600], ['huge', 1500], ['grand', 1000]]) {
  const t0 = performance.now(), s = new Siege(new THREE.Scene(), 1, size, cap); s.ready(); const made = performance.now() - t0, a = s.castle.aims, ms = [], all = []; let shot = 0, idle = 0, bad = 0;
  for (let t = -1; t < 15; t += 1 / 60) { if (t >= -.5 + shot * 1.1 && t < 12) s.fire(from, a[shot++ % a.length], 3.2, .6); const q = performance.now(); s.update(1 / 60 + 1e-9); all.push(performance.now() - q); ms.push(s.stepMs); if (t < 1) idle = Math.max(idle, at(ms, .5)); }
  for (const i of s.items) if (!(i.body ? i.body.translation().y > -1 : i.p.y > -1)) bad++;
  const f = v => v.toFixed(1); console.log(`${size} ${cap}: build ${f(made)} ms, idle ${f(idle)}, physics typical ${f(at(ms, .5))} slowest1% ${f(at(ms, .99))} max ${f(Math.max(...ms))}, all work slowest1% ${f(at(all, .99))} max ${f(Math.max(...all))}, moving ${s.most}, down ${s.down}, under ground ${bad}`); s.dispose();
}
