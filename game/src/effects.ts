// Rubble, dust and flames. Decoration only: nothing here changes the match.
import * as THREE from 'three';
import { STONE } from './teams';

interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; life: number; full: number; spin: number }

const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
const dummy = new THREE.Object3D(), flashAt = new THREE.Matrix4();
const rand = (a: number, b: number): number => a + Math.random() * (b - a); // looks only, never the rules

/** A fixed set of cubes that fly, fall and fade. The oldest is reused when all are busy. */
class Cubes {
  readonly mesh: THREE.InstancedMesh;
  private bits: (Bit | null)[];
  private next = 0;
  constructor(private count: number, material: THREE.Material, private gravity: number, shadow: boolean) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, count);
    this.mesh.castShadow = this.mesh.receiveShadow = shadow;
    this.mesh.frustumCulled = false;
    this.bits = Array.from({ length: count }, () => null);
    this.clear();
  }
  add(bit: Omit<Bit, 'full' | 'spin'>, color: THREE.Color): void {
    this.bits[this.next] = { ...bit, full: bit.life, spin: rand(-6, 6) };
    this.mesh.setColorAt(this.next, color);
    this.mesh.instanceColor!.needsUpdate = true;
    this.next = (this.next + 1) % this.count;
  }
  clear(): void {
    this.bits.fill(null);
    for (let i = 0; i < this.count; i++) this.mesh.setMatrixAt(i, hidden);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  /** Rubble falls and lies where it lands; dust slows down and shrinks away. */
  move(dt: number): void {
    this.bits.forEach((b, i) => {
      if (!b) return;
      b.life -= dt;
      if (b.life <= 0) { this.bits[i] = null; this.mesh.setMatrixAt(i, hidden); return; }
      b.vy -= this.gravity * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (this.gravity === 0) { const slow = Math.exp(-2.5 * dt); b.vx *= slow; b.vy *= slow; b.vz *= slow; }
      if (b.y < b.size / 2) {
        b.y = b.size / 2;
        b.vy = Math.abs(b.vy) > 1.5 ? Math.abs(b.vy) * 0.35 : 0;
        b.vx *= 0.55; b.vz *= 0.55; b.spin *= 0.4;
      }
      dummy.position.set(b.x, b.y, b.z);
      const turn = b.spin * (b.full - b.life);
      dummy.rotation.set(turn, turn * 0.7, 0);
      dummy.scale.setScalar(this.gravity === 0 ? b.size * Math.min(1, (b.life / b.full) * 1.6) : b.size);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const RUBBLE = STONE.map(shades => shades.map(c => new THREE.Color(c)));
const EARTH = ['#6d5b45', '#83705a', '#57683f'].map(c => new THREE.Color(c));
const SMOKE = ['#e9ecf2', '#c9ced8', '#aab0bc'].map(c => new THREE.Color(c));
const pick = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

const FLASHES = 24; // at once
const FLASH_SECONDS = 0.06, FLASH_PICTURES = 2; // both must pass, so a slow PC shows it too and a fast one long enough

const FLAMES = 6; // to a square
const MOST_FIRES = 60; // drawn at once; the rules have no limit

export class Effects {
  readonly group = new THREE.Group();
  private rubble = new Cubes(500, new THREE.MeshStandardMaterial({ roughness: 1 }), 16, true);
  private dust = new Cubes(900, new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, opacity: 0.75, depthWrite: false }), 0, false);
  private flames = new THREE.InstancedMesh(new THREE.ConeGeometry(0.5, 1, 5), new THREE.MeshBasicMaterial(), FLAMES * MOST_FIRES);
  /** White blocks where walls just broke. */
  private white = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true }), FLASHES);
  private flashing: { x: number; z: number; wide: number; tall: number; time: number; pictures: number }[] = [];
  private clock = 0;
  private shake = 0;

  constructor(private calm: boolean) {
    this.flames.frustumCulled = this.white.frustumCulled = false;
    this.flames.count = this.white.count = 0;
    this.white.renderOrder = 4; // over the dust, under the crosshairs
    const colors = ['#ff7a1a', '#ff9a2e', '#ffd23f'].map(c => new THREE.Color(c));
    for (let i = 0; i < FLAMES * MOST_FIRES; i++) this.flames.setColorAt(i, colors[i % 3]);
    this.group.add(this.rubble.mesh, this.dust.mesh, this.flames, this.white);
  }

  /** Loose rubble and dust go; fires are part of the board and stay. */
  clear(): void { this.rubble.clear(); this.dust.clear(); this.flashing = []; this.shake = 0; }

  private puff(x: number, y: number, z: number, count: number, colors: THREE.Color[], speed: number, size: number): void {
    for (let i = 0; i < (this.calm ? Math.ceil(count / 3) : count); i++) {
      const a = rand(0, Math.PI * 2), s = rand(0.3, 1) * speed;
      this.dust.add({ x, y, z, vx: Math.cos(a) * s, vy: rand(0.4, 1.6), vz: Math.sin(a) * s, size: rand(0.5, 1) * size, life: rand(0.4, 0.9) }, pick(colors));
    }
  }

  /** Bits thrown along the way the ball was going: `way` is 1 for right, -1 for left. */
  private chunks(x: number, z: number, way: number, count: number, colors: THREE.Color[], size: number): void {
    for (let i = 0; i < count; i++) {
      this.rubble.add({
        x: x + rand(-0.4, 0.4), y: rand(0.1, 0.8), z: z + rand(-0.4, 0.4),
        vx: way * rand(-0.5, 4), vy: rand(2.5, 6.5), vz: rand(-2.5, 2.5), size: rand(0.6, 1) * size, life: 999,
      }, pick(colors));
    }
  }

  /** One faint puff behind a flying ball. */
  trail(x: number, y: number, z: number): void {
    this.dust.add({ x, y, z, vx: rand(-0.2, 0.2), vy: rand(-0.1, 0.3), vz: rand(-0.2, 0.2), size: rand(0.3, 0.45), life: rand(0.45, 0.7) }, pick(SMOKE));
  }

  muzzle(x: number, y: number, z: number): void { this.puff(x, y, z, 9, SMOKE, 1.6, 0.5); }
  /** A wall breaks. The size is that of the wall that stood there, a little bigger, so the flash covers it. */
  wall(x: number, z: number, way: number, wide: number, tall: number): void {
    this.chunks(x, z, way, 14, RUBBLE[way > 0 ? 1 : 0], 0.32);
    this.puff(x, 0.5, z, 12, SMOKE, 2.4, 0.6);
    if (!this.calm && this.flashing.length < FLASHES) this.flashing.push({ x, z, wide, tall, time: 0, pictures: 0 });
  }
  ground(x: number, z: number, way: number): void {
    this.chunks(x, z, way, 4, EARTH, 0.17);
    this.puff(x, 0.2, z, 7, EARTH, 1.6, 0.4);
  }
  /** Moves the whole picture, so it is kept for what matters: both players are aiming. `far` is in squares. */
  jolt(far: number): void { if (!this.calm) this.shake = Math.max(this.shake, far); }
  /** Where a white flash shows now. */
  get flashes(): { x: number; z: number }[] { return this.flashing.filter(f => f.pictures > 0); }
  bounce(x: number, z: number): void { this.puff(x, 1.2, z, 6, SMOKE, 1.6, 0.35); }

  /** Moves everything and draws a fire on each of these spots. Returns how far to shake the camera. */
  move(dt: number, fires: { x: number; z: number }[]): { x: number; z: number } {
    this.rubble.move(dt);
    this.dust.move(dt);
    this.clock += this.calm ? 0 : dt;
    this.flashing = this.flashing.filter(f => f.pictures < FLASH_PICTURES || f.time < FLASH_SECONDS);
    this.white.count = this.flashing.length;
    this.flashing.forEach((f, i) => {
      this.white.setMatrixAt(i, flashAt.makeScale(f.wide, f.tall, f.wide).setPosition(f.x, 0, f.z));
      f.pictures++;
      f.time += dt;
    });
    this.white.instanceMatrix.needsUpdate = true;
    const shown = fires.slice(0, MOST_FIRES);
    this.flames.count = shown.length * FLAMES;
    shown.forEach((f, n) => {
      for (let i = 0; i < FLAMES; i++) {
        const a = (i / FLAMES) * Math.PI * 2 + n, wave = Math.sin(this.clock * (7 + i * 1.3) + i * 2 + n * 1.7);
        const tall = (i === 2 ? 1.25 : 0.75) + wave * 0.22, out = i === 2 ? 0 : 0.27;
        dummy.position.set(f.x + Math.cos(a) * out, tall / 2, f.z + Math.sin(a) * out);
        dummy.rotation.set(wave * 0.12, a, 0);
        dummy.scale.set(0.42, tall, 0.42);
        dummy.updateMatrix();
        this.flames.setMatrixAt(n * FLAMES + i, dummy.matrix);
      }
    });
    this.flames.instanceMatrix.needsUpdate = true;
    this.shake *= Math.exp(-9 * dt);
    return { x: rand(-1, 1) * this.shake, z: rand(-1, 1) * this.shake };
  }
}
