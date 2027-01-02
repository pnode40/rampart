// Solo shooting test: aim, fire, watch it soar, and find the distance, flight time and wind that feel right.
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-simd-compat';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { makeWorld } from '../speed-test/scene.js';
import { Siege } from '../speed-test/siege.js';
import { Sound } from './sound.js';

const $ = id => document.getElementById(id), G = 9.81, SCALE = 1.8, FRONT = 13 * SCALE, GUN_X = 33, RELOAD = 2.5, GLASS = 11, SEGS = 260;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), deg = 180 / Math.PI, V = new THREE.Vector3(), frame = () => new Promise(r => requestAnimationFrame(r));
const set = { distance: 230, time: 7, wind: 5 }; try { const s = JSON.parse(localStorage.getItem('siege-sliders')); for (const k in set) if (Number.isFinite(s?.[k])) set[k] = clamp(s[k], +$(k).min, +$(k).max); } catch { /* start from the usual numbers */ }
const sound = new Sound();
let r, w, cam, siege, flag, clock = 0, ready = 0, playing = false, aiming = false, glass = 0, holdGlass = false, heading = 1.1, shots = 0, last = 0, fps = 60, recoil = 0, muted = false, base = { pitch: 0, fov: 41 };
const aim = { yaw: 0, pitch: -.03 }, gun = new THREE.Vector3(), from = new THREE.Vector3(), target = new THREE.Vector3(), look = new THREE.Quaternion(), sight = new THREE.Quaternion(), trails = [], keys = new Set();

// ---- the view: wide enough for the cannon below and the top of the arc above ----
function place() {
  const z = FRONT + set.distance; gun.set(GUN_X, w.land(GUN_X, z), z); w.cannon.position.copy(gun); from.copy(gun).add(V.set(-.6, 6.6, -1.6)); cam.position.set(-6, Math.max(20 + 16 * set.distance / 165, w.land(-6, z + 82) + 16), z + 82);
  const top = Math.atan2(from.y + G * set.time ** 2 / 8 - cam.position.y, cam.position.z - (FRONT + z) / 2) * deg + 2, low = Math.atan2(gun.y + 1 - cam.position.y, 82) * deg - 1; base.want = clamp(top - low, 38, 56); base.wantPitch = low + base.want / 2; flag.position.set(gun.x + 9, gun.y, gun.z - 1);
}
function resize() { r.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; }

// ---- wind: turns slowly, gusts a little ----
function windNow() { const a = heading + .5 * Math.sin(clock * .11) + .3 * Math.sin(clock * .27 + 1), f = set.wind / 10 * (1 + .25 * Math.sin(clock * .4 + 2)); return { x: Math.sin(a) * f, z: -Math.cos(a) * f, f }; } // heading 0 blows away from you
function windWords(x, z) { const m = v => Math.round(Math.abs(v) * set.time ** 2 / 2), a = m(x), b = m(z), s = []; if (a) s.push(`${a} m ${x > 0 ? 'right' : 'left'}`); if (b) s.push(`${b} m ${z < 0 ? 'long' : 'short'}`); return s.length ? `Pushes the ball ${s.join(', ')}` : 'No push'; }

/** What the crosshair is on: the first standing brick, else the ground, else a spot in the air over the castle. */
function findTarget() {
  const o = cam.position, d = V.set(0, 0, -1).applyQuaternion(sight), c = siege.castle; let best = 1e9;
  for (let i = 0; i < c.bricks.length; i++) { if (!c.standing[i]) continue; const b = c.bricks[i]; let a = (b.z + b.d / 2 - o.z) / d.z, e = (b.z - b.d / 2 - o.z) / d.z; if (a >= best) continue;
    const x1 = (b.x - b.w / 2 - o.x) / d.x, x2 = (b.x + b.w / 2 - o.x) / d.x, y1 = (b.y - b.h / 2 - o.y) / d.y, y2 = (b.y + b.h / 2 - o.y) / d.y; a = Math.max(a, Math.min(x1, x2), Math.min(y1, y2)); e = Math.min(e, Math.max(x1, x2), Math.max(y1, y2)); if (a <= e && a > 0 && a < best) best = a; }
  if (best === 1e9 && d.y < 0) for (let t = 90; t < 420; t += 2) if (o.y + d.y * t < Math.max(0, w.land(o.x + d.x * t, o.z + d.z * t))) { best = t; break; }
  if (best === 1e9) best = (0 - o.z) / d.z; target.copy(d).multiplyScalar(best).add(o);
}
function fire() {
  if (!playing || clock < ready) return false; ready = clock + RELOAD; shots++; recoil = 1.6; siege.fire(from, [target.x, target.y, target.z], set.time, 0); const ball = siege.balls.at(-1); siege.puff(from.x - .5, from.y, from.z - 3, 40, 1, 1.5, 2.6, .35);
  const g = new LineGeometry(); g.setPositions(new Float32Array((SEGS + 1) * 3)); g.instanceCount = 0; const line = new Line2(g, new LineMaterial({ color: '#ffffff', linewidth: 3, transparent: true, opacity: .85, depthWrite: false, fog: false })); line.frustumCulled = false; w.scene.add(line);
  trails.push({ ball, line, buf: g.attributes.instanceStart.data, n: 0, last: from.clone(), voice: sound.flight(), gone: 0 }); sound.fire(.35); return true;
}
function panOf(x) { return clamp(x / 90, -1, 1); }
const on = {
  hit({ x, down, toppled }) { const el = $('gain'); el.textContent = `+${down.toLocaleString('en-US')}`; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); sound.hit(panOf(x), glass > .5); if (toppled) sound.collapse(panOf(x), down); },
  miss(p) { sound.miss(panOf(p.x)); },
};
function newCastle() { siege?.dispose(); for (const t of trails) { t.voice.stop(); w.scene.remove(t.line); t.line.geometry.dispose(); t.line.material.dispose(); } trails.length = 0; siege = new Siege(w.scene, 1, 'grand', 1000, SCALE, { dusty: 1.6, haze: .85, punch: 1.15, blast: 2.17, ballR: 1.15, lines: false, ground: w.land, on }); siege.ready(); shots = 0; ready = clock; }

function update(dt) {
  clock += dt; const air = windNow(); siege.air.x = air.x; siege.air.z = air.z; siege.update(dt); recoil *= Math.exp(-dt * 4);
  for (const t of trails) { const b = t.ball, flying = !b.body && !b.stuck;
    if (flying) { const p = b.m.position; if (t.n < SEGS && p.distanceTo(t.last) > 1.4) { t.buf.array.set([t.last.x, t.last.y, t.last.z, p.x, p.y, p.z], t.n * 6); t.n++; t.last.copy(p); t.buf.needsUpdate = true; t.line.geometry.instanceCount = t.n; } t.voice.follow(Math.min(1, b.age / b.time), panOf(p.x)); }
    else { if (!t.gone) t.voice.stop(); t.gone += dt; t.line.material.opacity = .85 * Math.max(0, 1 - t.gone / 1.5); t.line.visible = t.gone < 1.5; } }
  while (trails.length && trails[0].gone > 1.6) { const t = trails.shift(); w.scene.remove(t.line); t.line.geometry.dispose(); t.line.material.dispose(); }
  // view
  const k = 1 - Math.exp(-dt * 6); base.fov += (base.want - base.fov) * k; base.pitch += (base.wantPitch - base.pitch) * k; glass += ((holdGlass ? 1 : 0) - glass) * (1 - Math.exp(-dt * 11)); if (glass < .002) glass = 0;
  const wide = 2 * Math.atan(Math.tan(base.fov / 2 / deg) * cam.aspect); aim.yaw = clamp(aim.yaw, -Math.min(.75, wide * .46), Math.min(.75, wide * .46)); aim.pitch = clamp(aim.pitch, (base.pitch - base.fov * .42) / deg, .3);
  look.setFromEuler(new THREE.Euler(base.pitch / deg, 0, 0)); sight.setFromEuler(new THREE.Euler(aim.pitch, -aim.yaw, 0, 'YXZ')); cam.quaternion.slerpQuaternions(look, sight, glass); cam.fov = base.fov + (GLASS - base.fov) * glass; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); findTarget();
  w.cannon.rotation.y = Math.atan2(-(target.x - from.x), -(target.z - from.z)); w.barrel.rotation.x = Math.atan2((target.y - from.y) / set.time + G * set.time / 2, Math.hypot(target.x - from.x, target.z - from.z) / set.time) * .85; w.cannon.position.copy(gun); w.cannon.position.z += recoil;
  { const c = flag.cloth, p = c.geometry.attributes.position, f = Math.min(1, air.f / .6); c.rotation.y = -Math.atan2(air.z, air.x); for (let i = 0; i < p.count; i++) { const u = flag.u[i]; p.setZ(i, Math.sin(u * 6 - clock * (4 + 7 * f)) * .5 * u); p.setY(i, flag.y[i] - (1 - f) * u * u * 3.4); } p.needsUpdate = true; c.geometry.computeVertexNormals(); }
  sound.wind(air.f); hud(air);
}
let hudAt = 0;
function hud(air) {
  V.set(0, 0, -1).applyQuaternion(sight).multiplyScalar(200).add(cam.position).project(cam); $('cross').style.transform = `translate(${(V.x + 1) / 2 * innerWidth}px,${(1 - V.y) / 2 * innerHeight}px)`; const left = clamp((ready - clock) / RELOAD, 0, 1); $('load').style.strokeDashoffset = 126 * left; $('cross').classList.toggle('wait', left > 0);
  $('glass').style.opacity = glass; $('needle').style.transform = `rotate(${Math.atan2(air.x, -air.z)}rad) scale(${.55 + .45 * Math.min(1, air.f)})`; $('needle').style.opacity = set.wind ? 1 : .2;
  // a ball above the picture gets a marker on the top edge
  const high = trails.filter(t => !t.ball.body && !t.ball.stuck && V.copy(t.ball.m.position).project(cam).y > 1 && V.z < 1 && Math.abs(V.x) < 1).map(t => V.copy(t.ball.m.position).project(cam).x)[0]; $('up').hidden = high === undefined || glass > .5; if (high !== undefined) $('up').style.left = `${(high + 1) * 50}%`;
  if (clock - hudAt > .15) { hudAt = clock; $('down').textContent = siege.down.toLocaleString('en-US'); $('shots').textContent = `${shots} ${shots === 1 ? 'shot' : 'shots'}`; $('push').textContent = windWords(air.x, air.z); $('fps').textContent = `${Math.round(fps)} frames a second`; }
}
function pad(dt) { // a controller, if the page is allowed to see one
  let p; try { p = [...navigator.getGamepads()].find(g => g?.connected); } catch { return; } if (!p) { pad.glass = false; return; }
  const dz = v => Math.abs(v) < .16 ? 0 : Math.sign(v) * ((Math.abs(v) - .16) / .84) ** 1.6, s = cam.fov / deg * .75 * dt, down = i => p.buttons[i]?.pressed, was = pad.was ?? []; aim.yaw += dz(p.axes[0]) * s; aim.pitch -= dz(p.axes[1]) * s; if (down(0) || down(7)) fire(); pad.glass = !!(down(6) || down(4));
  const list = ['distance', 'time', 'wind']; pad.pick ??= 0; for (const [b, d] of [[12, -1], [13, 1]]) if (down(b) && !was[b]) pad.pick = (pad.pick + d + 3) % 3; for (const [b, d] of [[14, -1], [15, 1]]) if (down(b) && !was[b]) { const el = $(list[pad.pick]); el.value = +el.value + d * +el.step * (list[pad.pick] === 'distance' ? 2 : 1); el.dispatchEvent(new Event('input')); } if ([12, 13, 14, 15].some(down)) $(list[pad.pick]).focus(); if (down(3) && !was[3]) newCastle(); pad.was = p.buttons.map(b => b.pressed);
}
function loop(now) {
  requestAnimationFrame(loop); const dt = (now - last) / 1000; last = now; if (!playing || dt <= 0) return; if (dt < 1) fps += (1 / dt - fps) * .03; const d = Math.min(dt, .05), s = cam.fov / deg * .55 * d * (keys.has('ShiftLeft') ? .5 : 1);
  if (keys.has('ArrowLeft')) aim.yaw -= s; if (keys.has('ArrowRight')) aim.yaw += s; if (keys.has('ArrowUp')) aim.pitch += s; if (keys.has('ArrowDown')) aim.pitch -= s; if (keys.has('Space')) fire(); pad(d); holdGlass = mouseGlass || keys.has('KeyZ') || !!pad.glass; update(d); r.render(w.scene, cam);
}

// ---- mouse, keys and sliders ----
let mouseGlass = false;
function grab() { aiming = true; document.activeElement?.blur(); document.body.classList.add('aiming'); try { r.domElement.requestPointerLock()?.catch?.(() => {}); } catch { /* works without it too */ } }
function letGo() { aiming = false; mouseGlass = false; document.body.classList.remove('aiming'); if (document.pointerLockElement) document.exitPointerLock(); }
function listen() {
  const c = r.domElement; c.addEventListener('mousedown', e => { if (!playing) return; if (!aiming) { grab(); return; } if (!document.pointerLockElement) grab(); if (e.button === 0) fire(); if (e.button === 2) mouseGlass = true; });
  addEventListener('mouseup', e => { if (e.button === 2) mouseGlass = false; }); addEventListener('contextmenu', e => { if (playing) e.preventDefault(); });
  addEventListener('mousemove', e => { if (!aiming) return; const s = cam.fov / deg / innerHeight; aim.yaw += e.movementX * s; aim.pitch -= e.movementY * s; });
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && aiming) letGo(); });
  addEventListener('keydown', e => { if (!playing) return; if (e.code === 'Tab') { e.preventDefault(); aiming ? letGo() : grab(); return; } if (e.code === 'Escape') { letGo(); return; } const slider = document.activeElement?.type === 'range'; if (slider && e.code.startsWith('Arrow')) return; if (e.code === 'Space' || e.code.startsWith('Arrow')) { if (document.activeElement?.tagName === 'BUTTON') document.activeElement.blur(); e.preventDefault(); }
    if (!e.repeat) { if (e.code === 'KeyR') newCastle(); if (e.code === 'KeyN') newWind(); if (e.code === 'KeyM') mute(); if (e.code === 'KeyF') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); } keys.add(e.code); });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); mouseGlass = false; }); addEventListener('resize', () => { resize(); place(); }); $('rebuild').onclick = newCastle; $('gust').onclick = newWind; $('quiet').onclick = mute;
  $('copy').onclick = async () => { const text = `Siege shooting test: distance ${set.distance} m, time in the air ${set.time} s, wind ${set.wind}. ${shots} shots, ${siege.down} bricks down, ${Math.round(fps)} frames a second at ${innerWidth}x${innerHeight}.`; $('mine').value = text; $('mine').hidden = false; try { await navigator.clipboard.writeText(text); $('copy').textContent = 'Copied'; } catch { $('mine').select(); $('copy').textContent = 'Press Ctrl+C'; } setTimeout(() => { $('copy').textContent = 'Copy my numbers'; }, 2500); };
}
function newWind() { heading = Math.random() * 6.283; }
function mute() { muted = !muted; sound.mute(muted); $('quiet').textContent = muted ? 'Sound on' : 'Sound off'; }
function sliders() { for (const k in set) { const el = $(k), show = () => { $(k + 'Is').textContent = k === 'distance' ? `${set[k]} m` : k === 'time' ? `${set[k]} seconds` : set[k] === 0 ? 'calm' : `${set[k]} of 15`; }; el.value = set[k]; show(); el.oninput = () => { set[k] = +el.value; show(); if (w) place(); try { localStorage.setItem('siege-sliders', JSON.stringify(set)); } catch { /* not kept */ } }; } }
sliders();

async function start() {
  $('go').disabled = true; $('go').textContent = 'Building the castle'; await frame(); await frame();
  try {
    const noise = sound.start().catch(e => { console.warn('no sound', e); sound.ac = null; }); await RAPIER.init();
    r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; $('view').append(r.domElement); w = makeWorld(r, true); w.cannon.scale.setScalar(3); w.scene.fog.density = .0017; cam = new THREE.PerspectiveCamera(41, 1, 1, 1700); cam.layers.enable(1);
    { flag = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.14, .18, 13, 8), new THREE.MeshStandardMaterial({ color: '#6b4a2e' })); pole.position.y = 6.5; const g = new THREE.PlaneGeometry(6, 3.2, 14, 4); g.translate(3, 0, 0); const cloth = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#d23b2c', side: THREE.DoubleSide, roughness: .8 })); cloth.position.y = 11.2; pole.castShadow = cloth.castShadow = true; flag.add(pole, cloth); flag.cloth = cloth; const p = g.attributes.position; flag.u = Array.from({ length: p.count }, (_, i) => p.getX(i) / 6); flag.y = Array.from({ length: p.count }, (_, i) => p.getY(i)); w.scene.add(flag); }
    resize(); place(); base.fov = base.want; base.pitch = base.wantPitch; aim.pitch = -.06; heading = Math.random() < .5 ? 1.1 : -1.1; newCastle(); listen(); await noise; $('start').hidden = true; $('hud').hidden = false; playing = true; grab(); last = performance.now(); if (!T.still) requestAnimationFrame(loop);
  } catch (e) { console.error(e); $('problem').textContent = `It could not start: ${e.message || e}`; $('go').textContent = 'Try again'; $('go').disabled = false; }
}
$('go').onclick = start;
/** For automatic checks: time moves only when told to, and the picture is drawn on request. */
const T = window.T = { still: new URLSearchParams(location.search).has('still'), set, aim, get siege() { return siege; }, get target() { return target; }, get cam() { return cam; }, fire, place, calm() { set.wind = 0; }, face(a) { heading = a; }, glass(v) { holdGlass = v; },
  point(x, y, z) { V.set(x, y, z).sub(cam.position); aim.yaw = Math.atan2(V.x, -V.z); aim.pitch = Math.atan2(V.y, Math.hypot(V.x, V.z)); update(1e-4); }, run(s) { for (let t = 0; t < s; t += 1 / 60) update(1 / 60); }, draw() { r.render(w.scene, cam); } };
