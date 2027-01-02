// One player's castle: the bricks you see, the physics behind them, the balls and the dust.
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-simd-compat';
import { buildCastle, hitCastle } from './castle.js';
import { R, rr, STONE, ROOF, stoneMaterial } from './scene.js';

const G = 9.81, STEP = 1 / 60, DUST = 700, TRAIL = 70;
const up = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), W = new THREE.Vector3(), C = new THREE.Color(), dQ = new THREE.Quaternion();
const box = new THREE.BoxGeometry(1, 1, 1);
const dot = new THREE.PlaneGeometry(2, 2);

export class Siege {
  /** dusty: how much more dust than the speed test. haze: how solid the dust looks. punch: how hard and wide a landing throws bricks and dust. ballR: ball size in metres. ground: height of the land at (x, z). on: called on a hit, a brick landing and a miss. */
  constructor(scene, layer, size, cap, scale = 1, { dusty = 1, haze = 1, punch = 1, blast = 1.5, ballR = .3, lines = true, ground = null, on = {} } = {}) {
    Object.assign(this, { dusty, haze, punch, blast, ballR, lines, ground, on, air: { x: 0, z: 0 }, room: Math.round(DUST * (dusty > 1 ? 4 : 1)) }); const DUSTS = this.room;
    this.scene = scene; this.cap = cap; this.castle = buildCastle(size, scale); this.scale = scale; this.front = Math.max(...this.castle.bricks.map(b => b.z)); this.down = 0; this.most = 0; this.stepMs = 0; this.t = 0; this.acc = 0; this.made = [];
    const b = this.castle.bricks, n = b.length;
    const world = this.world = new RAPIER.World({ x: 0, y: -G, z: 0 }); world.timestep = STEP;
    world.createCollider(RAPIER.ColliderDesc.cuboid(200, 1, 200).setTranslation(0, -1, 0).setFriction(.9));
    const mesh = m => { const g = box.clone(), s = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('seed', s); const o = new THREE.InstancedMesh(g, m, n); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.layers.set(layer); o.seed = s; scene.add(o); this.made.push(o); return o; };
    const mat = stoneMaterial(true); this.fixed = mesh(mat); this.loose = mesh(mat); this.loose.count = 0; this.loose.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.cols = b.map((k, i) => {
      if (k.q) Q.set(...k.q); else Q.identity();
      this.fixed.setMatrixAt(i, M.compose(P.set(k.x + rr(-.012, .012), k.y, k.z + rr(-.02, .02)), Q, Z.set(k.w - .012, k.h - .012, k.d - .012)));
      const list = k.kind ? ROOF : STONE, age = k.kind ? 1 : .8 + .2 * Math.min(1, k.y / 3.5);
      this.fixed.setColorAt(i, C.set(list[Math.floor(R() * list.length)]).multiplyScalar(rr(.86, 1.08) * age)); this.fixed.seed.setX(i, R());
      const d = RAPIER.ColliderDesc.cuboid(k.w / 2 - .012, k.h / 2 - .012, k.d / 2 - .012).setTranslation(k.x, k.y, k.z).setFriction(.8); if (k.q) d.setRotation({ x: k.q[0], y: k.q[1], z: k.q[2], w: k.q[3] });
      return world.createCollider(d);
    });
    this.items = []; this.real = 0; this.queue = []; this.balls = [];
    // dust, one shared pool
    { const g = dot.clone(); this.dA = new THREE.InstancedBufferAttribute(new Float32Array(DUSTS * 4), 4).setUsage(THREE.DynamicDrawUsage); this.dB = new THREE.InstancedBufferAttribute(new Float32Array(DUSTS * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('a4', this.dA); g.setAttribute('b2', this.dB);
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 a4;attribute vec2 b2;varying vec2 u;varying vec2 b;void main(){u=position.xy;b=b2;vec4 c=viewMatrix*vec4(a4.xyz,1.);c.xy+=position.xy*a4.w;gl_Position=projectionMatrix*c;}',
        fragmentShader: 'varying vec2 u;varying vec2 b;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}void main(){float r=length(u);if(r>1.)discard;float k=n(u*2.+b.y)*.6+n(u*5.+b.y)*.4;float a=smoothstep(1.,.15,r+k*.55-.2)*b.x;gl_FragColor=vec4(vec3(.72,.62,.47)*(.8+.4*k+.15*u.y),a);\n#include <colorspace_fragment>\n}' });
      const o = new THREE.InstancedMesh(g, m, DUSTS); o.frustumCulled = false; o.layers.set(layer); scene.add(o); this.made.push(o); this.dust = []; this.dustMesh = o; o.count = 0; }
    this.layer = layer; this.ballMat = new THREE.MeshStandardMaterial({ color: '#2b2a2b', roughness: .42, metalness: .8 }); this.ballGeo = new THREE.SphereGeometry(ballR, 28, 18);
  }

  puff(x, y, z, n, spread, size, life = 2.2, thick = .5) { for (let i = 0; i < n && this.dust.length < this.room; i++) this.dust.push({ x: x + rr(-spread, spread), y: y + rr(-spread, spread) * .7, z: z + rr(-spread, spread), vx: rr(-1.5, 1.5), vy: rr(.2, 1.8), vz: rr(-.3, 2.5), s: size * rr(.6, 1.3), t: 0, life: life * rr(.6, 1.2), k: R() * 90, a: thick * this.haze }); }

  /** Fires so that the ball comes down on (x, y, z) after `time` seconds. */
  fire(from, [x, y, z], time, wind) {
    const v = new THREE.Vector3((x - from.x) / time - wind * time / 2, (y - from.y) / time + G * time / 2, (z - from.z) / time), m = new THREE.Mesh(this.ballGeo, this.ballMat); m.castShadow = true; m.position.copy(from); m.layers.set(this.layer);
    const line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 3), 3)), new THREE.LineBasicMaterial({ color: '#fff', transparent: true, opacity: .75 })); line.frustumCulled = false; line.layers.set(this.layer); line.geometry.setDrawRange(0, 0);
    this.scene.add(m, line); this.made.push(m, line); this.balls.push({ m, line, p: from.clone(), v, wind, n: 0, every: 0, body: null, age: 0, time }); this.puff(from.x, from.y, from.z - .6, 14, .35, .45, 1.1); return v;
  }

  /** Brick i stops being part of the wall. It falls by real physics while there is room, else by a cheap sum. */
  release(i, v, w) {
    const b = this.castle.bricks[i], at = this.loose.count++; this.world.removeCollider(this.cols[i], false); this.fixed.getMatrixAt(i, M); M.decompose(P, Q, Z); this.loose.setMatrixAt(at, M); this.fixed.getColorAt(i, C); this.loose.setColorAt(at, C); this.loose.seed.setX(at, this.fixed.seed.getX(i));
    this.fixed.setMatrixAt(i, M.makeScale(0, 0, 0)); this.dirty = true; this.down++;
    const it = { at, s: Z.clone(), t: 0, body: null, p: P.clone(), q: Q.clone(), v: v.clone(), w: w.clone(), rest: .15 + R() * .9 };
    if (this.real < this.cap) {
      it.body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(P.x, P.y, P.z).setRotation(Q).setLinvel(v.x, v.y, v.z).setAngvel(w).setAngularDamping(.25));
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(b.w / 2 - .02, b.h / 2 - .02, b.d / 2 - .02).setFriction(.75).setRestitution(.05).setDensity(2), it.body); this.real++;
    }
    this.items.push(it);
  }

  strike(x, y, z, vel) {
    const c = this.castle, h = hitCastle(c, x, y, z, this.blast * this.scale), w = new THREE.Vector3(), v = new THREE.Vector3(), spin = k => w.set(rr(-k, k), rr(-k, k), rr(-k, k));
    for (const i of h.blasted) { const b = c.bricks[i]; v.set(b.x - x, b.y - y, b.z - z).normalize().multiplyScalar(rr(1.5, 5)).addScaledVector(vel, .12); v.z += rr(0, 5); v.y += rr(0, 3); v.multiplyScalar(this.punch); this.release(i, v, spin(5)); }
    for (const i of h.dropped) this.release(i, v.set(0, -.2, rr(0, .8)), spin(1));
    for (const { part, list } of h.toppled) { // leans towards the hole as it goes, and breaks up from the bottom
      const lean = new THREE.Vector3(x - part.cx, 0, z - part.cz).normalize(), axis = up.clone().cross(lean).multiplyScalar(.28);
      this.queue.push({ list, at: 0, axis, hinge: new THREE.Vector3(x, y, z) }); }
const k = this.scale * this.punch, d = this.dusty;
    if (d === 1) { this.puff(x, y, z + .4, 46, 1.3 * k, 1.1 * k); if (h.toppled.length) this.puff(x, y, z + .5, 90, 3.2 * k, 1.9 * k, 3.5); }
    else {
      this.puff(x, y + k, z + 2.2 * k, 90, 2.2 * k, 1.9 * k * d, 5, .42); this.puff(x, y + k, z + 2 * k, 24, 1.2 * k, .9 * k * d, 1.1, .8);
      // a falling tower throws out a cloud that rolls along the ground, and a veil that hangs after it
      for (const { part, list } of h.toppled) if (!part.parent) { const from = this.dust.length, wide = Math.min(5, Math.sqrt(list.length) / 5) * k; this.puff(part.cx, 1.5 * k, part.cz + wide * .6, 130, wide, 2.1 * k * d, 7, .3); for (const p of this.dust.slice(from)) { const a = Math.atan2(p.z - part.cz, p.x - part.cx), v = rr(2, 8); p.vx = Math.cos(a) * v; p.vz = Math.abs(Math.sin(a)) * v + 1; p.vy = rr(.3, 2.6); } this.puff(part.cx, 6 * k, part.cz + wide * .5, 50, wide, 2.4 * k * d, 9, .2); }
    }
    this.on.hit?.({ x, y, z, down: h.blasted.length + h.dropped.length + h.toppled.reduce((n, t) => n + t.list.length, 0), toppled: h.toppled.length });
  }

  tick() { // one sixtieth of a second
    this.t += STEP; const c = this.castle, v = new THREE.Vector3();
    for (const q of this.queue) { const end = Math.min(q.list.length, q.at + 130); for (; q.at < end; q.at++) { const b = c.bricks[q.list[q.at]]; v.set(b.x, b.y, b.z).sub(q.hinge).cross(q.axis).negate(); this.release(q.list[q.at], v, W.copy(q.axis).add(P.set(rr(-.3, .3), rr(-.3, .3), rr(-.3, .3)))); } } this.queue = this.queue.filter(q => q.at < q.list.length);
    for (const b of this.balls) {
      b.age += STEP;
      if (b.stuck) { b.line.material.opacity = Math.max(0, b.line.material.opacity - .012); continue; }
      if (b.body) { const t = b.body.translation(); b.p.set(t.x, t.y, t.z); b.line.material.opacity = Math.max(0, b.line.material.opacity - .012); }
      else {
        b.v.y -= G * STEP; b.v.x += (b.wind + this.air.x) * STEP; b.v.z += this.air.z * STEP; b.p.addScaledVector(b.v, STEP); const br = this.ballR, low = this.ground ? Math.max(0, this.ground(b.p.x, b.p.z)) : 0; let hit = b.p.y < low + br, brick = false;
        if (b.p.z < this.front + 3) for (let i = 0; i < c.bricks.length && !hit; i++) if (c.standing[i]) { const k = c.bricks[i]; if (Math.abs(k.y - b.p.y) < k.h / 2 + br) { hit = Math.abs(k.x - b.p.x) < k.w / 2 + br && Math.abs(k.z - b.p.z) < k.d / 2 + br; if (hit) brick = true; } }
        if (hit) { if (brick) this.strike(b.p.x, b.p.y, b.p.z, b.v); else { this.puff(b.p.x, low + .3, b.p.z, 20 * this.dusty, .6 * this.scale * this.punch, .8 * this.scale * this.dusty * this.punch, 3); this.on.miss?.(b.p); if (low > .2 || this.ground?.(b.p.x, b.p.z) < -.3) { b.stuck = true; b.v.set(0, 0, 0); continue; } } b.v.multiplyScalar(.45); b.body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(b.p.x, Math.max(br + .05, b.p.y), b.p.z).setLinvel(b.v.x, b.v.y, b.v.z).setCcdEnabled(true).setLinearDamping(.4)); this.world.createCollider(RAPIER.ColliderDesc.ball(br).setDensity(br > .5 ? 2 : 7), b.body); }
        else if (b.every++ % 3 === 0 && b.n < TRAIL) { const a = b.line.geometry.attributes.position; a.setXYZ(b.n++, b.p.x, b.p.y, b.p.z); a.needsUpdate = true; b.line.geometry.setDrawRange(0, b.n); }
      }
    }
    const t = performance.now(); this.world.step(); this.stepMs += performance.now() - t;
    for (const i of this.items) { if (i.done) continue; i.t += STEP; i.moved = true;
      if (this.dusty > 1 && !i.landed && i.t > .5) { const p = i.body ? i.body.translation() : i.p; if (p.y < 1.6 * this.scale) { i.landed = true; if (R() < .1) this.puff(p.x, p.y, p.z + .5, 1, .5, 1.3 * this.scale * this.dusty, 4, .25); } }
      if (i.body) { if (i.t > 9 || i.body.isSleeping()) { i.last = true; } }
      else { i.v.y -= G * STEP; i.p.addScaledVector(i.v, STEP); const s = i.w.length(); if (s > 1e-3) { dQ.setFromAxisAngle(W.copy(i.w).divideScalar(s), s * STEP); i.q.premultiply(dQ); } if (i.p.y < i.rest && i.v.y < 0) { i.p.y = i.rest; if (i.v.y < -3 && !i.hopped) { i.hopped = true; i.v.y *= -.16; i.v.x += rr(-1.5, 1.5); i.v.z += rr(-.5, 2); } else i.last = true; } } }
    for (const d of this.dust) { d.t += STEP; d.x += d.vx * STEP; d.y += d.vy * STEP; d.z += d.vz * STEP; d.vx *= .985; d.vz *= .985; d.vy *= .99; d.s += STEP * .9; } this.dust = this.dust.filter(d => d.t < d.life);
    this.most = Math.max(this.most, this.real);
  }

  update(dt) {
    this.acc = Math.min(this.acc + dt, STEP * 3); this.stepMs = 0; while (this.acc >= STEP) { this.tick(); this.acc -= STEP; }
    for (const i of this.items) if (i.moved) { i.moved = false; if (i.body) { const p = i.body.translation(), q = i.body.rotation(); M.compose(P.set(p.x, p.y, p.z), Q.set(q.x, q.y, q.z, q.w), i.s); } else M.compose(i.p, i.q, i.s); this.loose.setMatrixAt(i.at, M); this.moving = true;
      if (i.last) { i.done = true; if (i.body) { i.body.setBodyType(RAPIER.RigidBodyType.Fixed, false); this.real--; } } }
    const send = (a, n, k) => { a.clearUpdateRanges(); a.addUpdateRange(0, n * k); a.needsUpdate = true; };
    if (this.moving) { send(this.loose.instanceMatrix, this.loose.count, 16); this.moving = false; }
    if (this.dirty) { this.fixed.instanceMatrix.needsUpdate = true; send(this.loose.instanceColor, this.loose.count, 3); send(this.loose.seed, this.loose.count, 1); this.dirty = false; }
    for (const b of this.balls) { b.m.position.copy(b.p); b.line.visible = this.lines && b.line.material.opacity > 0; if (!b.body && !b.stuck) b.m.position.addScaledVector(b.v, this.acc); }
    this.dustMesh.count = this.dust.length; this.dust.forEach((d, i) => { this.dA.setXYZW(i, d.x, d.y, d.z, d.s); this.dB.setXY(i, d.a * Math.min(1, d.t * 8) * (1 - d.t / d.life), d.k); }); if (this.dust.length) { send(this.dA, this.dust.length, 4); send(this.dB, this.dust.length, 2); }
  }
  /** Room for colours must exist before the first brick is let go. */
  ready() { this.loose.setColorAt(0, C.set('#fff')); this.fixed.instanceColor.needsUpdate = true; }
  dispose() { for (const o of this.made) { this.scene.remove(o); o.geometry?.dispose(); o.material?.dispose(); o.dispose?.(); } this.world.free(); }
}
