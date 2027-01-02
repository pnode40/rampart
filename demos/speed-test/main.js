// Plays six short scenes on a split screen, times every frame, and says in plain words how this PC did.
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-simd-compat';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { makeWorld } from './scene.js';
import { Siege } from './siege.js';

const $ = id => document.getElementById(id), q = new URLSearchParams(location.search);
const STAGES = [
  { name: 'Small castle', size: 'small', cap: 200 },
  { name: 'Big castle', size: 'big', cap: 200 },
  { name: 'Big castle, more falling bricks', size: 'big', cap: 600 },
  { name: 'Big castle, sharper shadows and glow', size: 'big', cap: 600, rich: true },
  { name: 'Huge castle', size: 'huge', cap: 600 },
  { name: 'Huge castle, most falling bricks', size: 'huge', cap: 1500 },
];
const LENGTH = +(q.get('len') || 15), FLIGHT = 3.2, WIND = .6, HOLD = +q.get('hold'); // hold: for pictures, stop at this second
let renderer, world, cams, gpuName = 'unknown', left = false;
const frame = () => new Promise(r => requestAnimationFrame(r));
const at = (list, k) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * k))] : 0; };
const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0;

function setup() {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); renderer.autoClear = false; renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); $('view').append(renderer.domElement);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'); if (info) gpuName = gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
  world = makeWorld(renderer); cams = [1, 2].map(l => { const c = new THREE.PerspectiveCamera(40, 1, 1, 1100); c.position.set(-.5, 4.3, 73.6); c.lookAt(0, 9.3, 0); c.layers.enable(l); return c; });
}
let W = 0, H = 0;
function fit() { W = innerWidth; H = innerHeight; renderer.setSize(W, H); const a = W / 2 / H; for (const c of cams) { c.aspect = a; c.fov = Math.max(34, Math.min(62, 2 * Math.atan(24.5 / 73 / a) * 57.2958)); c.updateProjectionMatrix(); } }

async function runStage(s, n) {
  $('stage').textContent = `Part ${n + 1} of ${STAGES.length}: ${s.name}`; $('wait').hidden = false; await frame(); await frame();
  fit(); const sides = [1, 2].map(l => new Siege(world.scene, l, s.size, s.cap)); sides.forEach(x => x.ready());
  const comps = s.rich ? cams.map(c => { const pr = renderer.getPixelRatio(), w = Math.floor(W / 2), k = new EffectComposer(renderer, new THREE.WebGLRenderTarget(w * pr, H * pr, { type: THREE.HalfFloatType, samples: 4 })); k.setPixelRatio(pr); k.setSize(w, H); k.addPass(new RenderPass(world.scene, c)); k.addPass(new UnrealBloomPass(new THREE.Vector2(w, H), .13, .5, .92)); k.addPass(new OutputPass()); return k; }) : null;
  const sh = world.sun.shadow, px = s.rich ? 4096 : 2048; if (sh.mapSize.x !== px) { sh.mapSize.set(px, px); sh.map?.dispose(); sh.map = null; }
  const gl = renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), asked = [], gpu = [];
  const aims = sides[0].castle.aims, from = new THREE.Vector3(1.2, 3.1, 67.3); let shot = 0, recoil = 0;
  const dts = [], cpu = [], phys = []; let tris = 0, time = -1, last = await frame(), frames = 0, hidden = false;
  const draw = () => cams.forEach((c, i) => { const w = Math.floor(W / 2), x = i * (W - w); renderer.setViewport(x, 0, w, H); renderer.setScissor(x, 0, w, H); renderer.setScissorTest(true); if (comps) comps[i].render(); else { renderer.clear(); renderer.render(world.scene, c); } });
  for (let i = 0; i < 12; i++) { draw(); await frame(); } $('wait').hidden = true; last = await frame();
  let clock = -1; while (clock < LENGTH && time < LENGTH * 2 && !left) {
    const now = await frame(), dt = Math.min(1, (now - last) / 1000); last = now; time += dt; if (document.hidden) hidden = true;
    if (innerWidth !== W || innerHeight !== H) { fit(); comps?.forEach(k => k.setSize(Math.floor(W / 2), H)); }
    const t0 = performance.now(), sim = HOLD ? .05 : Math.min(dt, .05); clock += sim;
    // Both players fire every 1.1 seconds at the same spots, a worst case on purpose.
    if (clock >= -.5 + shot * 1.1 && clock < LENGTH - 3) { const a = aims[shot % aims.length], v = sides[0].fire(from, a, FLIGHT, WIND); sides[1].fire(from, a, FLIGHT, WIND); world.cannon.rotation.y = Math.atan2(-v.x, -v.z); world.barrel.rotation.x = Math.atan2(v.y, -v.z) * .75; recoil = .5; shot++; }
    recoil *= Math.exp(-sim * 5); world.cannon.position.z = 69 + recoil;
    for (const x of sides) x.update(sim);
    const query = ext && asked.length < 6 ? gl.createQuery() : null; if (query) gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
    renderer.info.autoReset = false; renderer.info.reset(); if (!HOLD || clock > HOLD - .05) draw(); tris = Math.max(tris, renderer.info.render.triangles);
    if (query) { gl.endQuery(ext.TIME_ELAPSED_EXT); asked.push(query); }
    while (asked.length && gl.getQueryParameter(asked[0], gl.QUERY_RESULT_AVAILABLE)) { const a = asked.shift(); if (!gl.getParameter(ext.GPU_DISJOINT_EXT) && time > 0) gpu.push(gl.getQueryParameter(a, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(a); }
    if (time > 0) { dts.push(dt * 1000); cpu.push(performance.now() - t0); phys.push(sides[0].stepMs + sides[1].stepMs); }
    if (frames++ % 6 === 0) sides.forEach((x, i) => { $('count' + i).textContent = `${x.down.toLocaleString('en-US')} bricks down`; });
    if (HOLD && clock > HOLD) { window.HELD = true; await new Promise(() => {}); }
  }
  asked.forEach(a => gl.deleteQuery(a));
  const r = { stage: n + 1, name: s.name, bricks: sides[0].castle.bricks.length * 2, moving: sides[0].most + sides[1].most, down: sides[0].down + sides[1].down, fps: 1000 / mean(dts), slow: 1000 / at(dts, .99), worst: Math.max(0, ...dts), cpu: mean(cpu), cpuSlow: at(cpu, .99), phys: mean(phys), physSlow: at(phys, .99), gpu: gpu.length ? mean(gpu) : null, tris, hidden };
  sides.forEach(x => x.dispose()); comps?.forEach(k => { k.passes.forEach(p => p.dispose?.()); k.dispose(); }); return r;
}
/** Smooth: 55+ frames a second and the slowest hundredth still at 30. Playable: 40+ and 18. */
const grade = r => r.skipped ? 'Skipped' : r.fps >= 55 && r.slow >= 29 ? 'Smooth' : r.fps >= 40 && r.slow >= 18 ? 'Playable' : 'Choppy';

async function run() {
  $('start').hidden = true; $('result').hidden = true; $('hud').hidden = false; left = false; document.body.classList.add('playing');
  try { await document.documentElement.requestFullscreen?.(); } catch { /* fine in a window too */ }
  $('stage').textContent = 'Painting the landscape'; $('wait').hidden = false; await frame(); await frame();
  const results = []; let hz = 0;
  try {
    await RAPIER.init(); if (!renderer) setup();
    const ticks = []; let a = await frame(); for (let i = 0; i < 40; i++) { const b = await frame(); ticks.push(b - a); a = b; } hz = Math.round(1000 / at(ticks, .5));
    const only = q.get('stage'); let stop = false;
    for (const [n, s] of STAGES.entries()) { if (only && +only !== n + 1) continue; if (left) break; if (stop) { results.push({ stage: n + 1, name: s.name, skipped: true }); continue; } const r = await runStage(s, n); if (left) break; results.push(r); if (r.fps < 12 && !only) stop = true; }
  } catch (e) { console.error(e); $('problem').textContent = `The test stopped: ${e.message || e}`; }
  show(results, hz);
}
function show(results, hz) {
  document.body.classList.remove('playing'); $('hud').hidden = true; $('wait').hidden = true; $('result').hidden = false; if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  const best = [...results].reverse().find(r => grade(r) === 'Smooth'), ok = [...results].reverse().find(r => grade(r) === 'Playable');
  $('verdict').textContent = best ? `Smooth up to: ${best.name.toLowerCase()}` : ok ? `Playable up to: ${ok.name.toLowerCase()}` : results.length ? 'Too heavy for this PC as it is' : 'The test did not finish';
  $('rows').replaceChildren(...results.map(r => { const tr = document.createElement('tr'); for (const t of [r.name, r.skipped ? '' : Math.round(r.fps), r.skipped ? '' : Math.round(r.slow), grade(r)]) { const td = document.createElement('td'); td.textContent = t; tr.append(td); } tr.lastChild.className = grade(r).toLowerCase(); return tr; }));
  const f = v => v.toFixed(1), pr = renderer?.getPixelRatio() ?? 1;
  $('report').value = [`Siege speed test 1, ${W}x${H} at ${pr}, screen ${hz} Hz`, `Graphics: ${gpuName}`, `Cores: ${navigator.hardwareConcurrency}`, ...results.map(r => r.skipped ? `${r.stage}. ${r.name}: skipped` : `${r.stage}. ${r.name}: ${f(r.fps)} fps, slowest 1% ${f(r.slow)}, worst frame ${f(r.worst)} ms | work ${f(r.cpu)}/${f(r.cpuSlow)} ms, physics ${f(r.phys)}/${f(r.physSlow)} ms, graphics ${r.gpu === null ? 'n/a' : f(r.gpu) + ' ms'} | ${r.bricks} bricks, ${r.moving} moving, ${r.down} down, ${(r.tris / 1e6).toFixed(2)}M triangles${r.hidden ? ' | TAB WAS HIDDEN' : ''}`), $('problem').textContent].filter(Boolean).join('\n');
  window.RESULT = results;
}
$('go').onclick = run; $('again').onclick = run; addEventListener('keydown', e => { if (e.key === 'Escape') left = true; }); document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('playing')) left = true; });
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('report').value); $('copy').textContent = 'Copied'; } catch { $('report').select(); $('copy').textContent = 'Press Ctrl+C to copy'; } };
if (q.has('auto')) run();
