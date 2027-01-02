// One picture of the far view: real 8-second flights with wind, seen from high up. ?t=seconds
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-simd-compat';
import { makeWorld } from './scene.js';
import { Siege } from './siege.js';
const q = new URLSearchParams(location.search), G = 9.81, FLIGHT = 8, WIND = .5, SCALE = 1.8, END = +(q.get('t') || 9.3);
await RAPIER.init();
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping;
const w = makeWorld(r, true), side = +(q.get('side') || 1), cam = new THREE.PerspectiveCamera(41, innerWidth / innerHeight, 1, 1600);
cam.position.set(-6, 36, 268); cam.lookAt(-4, 25, 0); cam.layers.enable(1);
const gun = new THREE.Vector3(33, w.land(33, 186), 186); w.cannon.position.copy(gun); w.cannon.scale.setScalar(3); w.scene.fog.density = .0017;
const s = new Siege(w.scene, 1, 'grand', 1500, SCALE); s.ready(); const a = s.castle.aims, from = gun.clone().add(new THREE.Vector3(-.6, 6.6, -1.6));
const shots = side === 1 ? [[0, 0], [1, .8], [5, 4.3], [3, 8.2]] : [[3, 0], [4, .8], [1, 2.6], [6, 6.3]];
const tubes = []; let v;
for (let t = 0, k = 0; t < END; t += 1 / 60) {
  while (k < shots.length && t >= shots[k][1]) { v = s.fire(from, a[shots[k][0]], FLIGHT, WIND).clone(); tubes.push({ v, at: t }); k++; }
  s.tick();
}
s.update(1 / 60 + 1e-9);
w.cannon.rotation.y = Math.atan2(-v.x, -v.z); w.barrel.rotation.x = Math.atan2(v.y, -v.z) * .8;
s.balls.forEach((b, i) => { b.line.visible = false; b.m.scale.setScalar(4); const T = Math.min(END - tubes[i].at, FLIGHT), age = Math.max(0, END - tubes[i].at - FLIGHT), pts = [];
  for (let t = .05; t <= T; t += .05) pts.push(new THREE.Vector3(from.x + tubes[i].v.x * t + WIND * t * t / 2, from.y + tubes[i].v.y * t - G * t * t / 2, from.z + tubes[i].v.z * t));
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, .32, 6), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .8 * Math.max(.12, 1 - age / 2), fog: false })); w.scene.add(m); });
r.render(w.scene, cam); document.title = 'READY'; console.warn('bricks', s.castle.bricks.length, 'down', s.down, 'peak', tubes[0].v.y ** 2 / 2 / G, 'width', 2 * Math.max(...s.castle.bricks.map(b => b.x)), 'height', Math.max(...s.castle.bricks.map(b => b.y)));
