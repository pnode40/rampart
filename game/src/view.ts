// Draws the match with three.js. It reads the board and never changes it or decides a rule.
import * as THREE from 'three';
import { Cell, H, W, at, isWalledIn, outside, sideOf, type Side } from './game/board';
import { canPlace, type Match, type Rules } from './game/match';
import type { Models } from './models';

export const TEAM = ['#5f78f0', '#e8503f'] as const;
/** Walled-in land. Red's is a cool red, because only fire may look orange. */
const SAFE_LAND = ['#6d8fc4', '#b5566c'] as const;
const WALL_HEIGHT = 0.75; // full height hides what stands behind
const TILT = 1.17; // how steeply the camera looks down, in radians
const RIM = 3; // squares of scenery around the board
const px = (x: number): number => x - W / 2 + 0.5;
const pz = (y: number): number => y - H / 2 + 0.5;

const box = new THREE.BoxGeometry(1, 1, 1);
const paint = (color: string, more: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...more });
const iron = paint('#343945', { roughness: 0.45, metalness: 0.35 });
const darkIron = paint('#23262f', { roughness: 0.5 });
const wood = paint('#6d4a3a');
const team = TEAM.map(c => paint(c));

function add(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

const wheel = new THREE.CylinderGeometry(0.3, 0.3, 0.16, 12).rotateZ(Math.PI / 2);
const tube = (front: number, back: number, length: number) => new THREE.CylinderGeometry(front, back, length, 12).rotateX(Math.PI / 2);
const barrelParts = { body: tube(0.24, 0.34, 1.5), lip: tube(0.33, 0.31, 0.2), band: tube(0.365, 0.365, 0.2) };

/** Our own cannon, filling 2 x 2 squares and pointing at the other side. */
function makeCannon(side: Side): THREE.Group {
  const cannon = new THREE.Group();
  for (const s of [-1, 1]) {
    add(cannon, box, wood, s * 0.38, 0.44, -0.1).scale.set(0.18, 0.46, 1.45);
    for (const z of [-0.5, 0.36]) add(cannon, wheel, darkIron, s * 0.56, 0.3, z);
  }
  add(cannon, box, wood, 0, 0.34, -0.1).scale.set(0.66, 0.18, 1.2);
  const barrel = new THREE.Group();
  barrel.position.set(0, 0.74, 0);
  barrel.rotation.x = -0.28;
  add(barrel, barrelParts.body, iron, 0, 0, 0.25);
  add(barrel, barrelParts.lip, darkIron, 0, 0, 1.02);
  add(barrel, barrelParts.band, team[side], 0, 0, -0.1);
  cannon.add(barrel);
  cannon.rotation.y = side === 0 ? Math.PI / 2 : -Math.PI / 2;
  return cannon;
}

/** The 2 x 2 marker: a frame in the team colour, with a red cross when a cannon can't go there. */
function makeMarker(side: Side): { group: THREE.Group; ghost: THREE.Object3D; cross: THREE.Object3D } {
  const group = new THREE.Group();
  const line = new THREE.MeshBasicMaterial({ color: new THREE.Color(TEAM[side]).lerp(new THREE.Color('#fff'), 0.35), depthTest: false });
  const bar = (x: number, z: number, w: number, d: number): void => { add(group, box, line, x, 0.12, z).scale.set(w, 0.12, d); };
  group.renderOrder = 1;
  for (const s of [-1, 1]) { bar(0, s, 2.14, 0.14); bar(s, 0, 0.14, 2.14); }
  const ghost = makeCannon(side);
  ghost.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    o.castShadow = false;
    o.material = (o.material as THREE.Material).clone();
    Object.assign(o.material, { transparent: true, opacity: 0.6 });
  });
  const cross = new THREE.Group();
  const red = new THREE.MeshBasicMaterial({ color: '#ff2f3f', depthTest: false });
  for (const turn of [1, -1]) {
    const arm = add(cross, box, red, 0, 0.3, 0);
    arm.scale.set(2.1, 0.08, 0.26);
    arm.rotation.y = turn * Math.PI / 4;
    arm.renderOrder = 2;
  }
  group.add(ghost, cross);
  group.traverse(o => { o.receiveShadow = false; });
  return { group, ghost, cross };
}

export class View {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(34, 1, 1, 300);
  private ground: THREE.InstancedMesh;
  private walls = new THREE.Group();
  private cannons = new THREE.Group();
  private flags: THREE.Object3D[] = [];
  private markers = ([0, 1] as const).map(makeMarker);
  private drawn = new Uint8Array(0);
  private walledCastles: boolean[] = [];

  constructor(canvas: HTMLCanvasElement, private models: Models, private rules: Rules, private calm: boolean) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.scene.background = new THREE.Color('#2b6a80');
    this.scene.add(new THREE.HemisphereLight('#d6e6ff', '#5b5040', 1.9));
    const sun = new THREE.DirectionalLight('#fff0d4', 2.6);
    sun.position.set(-10, 26, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 18, bottom: -18, near: 1, far: 70 });
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun, this.walls, this.cannons, ...this.markers.map(m => m.group));

    this.ground = new THREE.InstancedMesh(box, paint('#fff', { roughness: 1 }), W * H);
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(200, 140).rotateX(-Math.PI / 2), paint('#2b6a80', { roughness: 0.6 }));
    water.position.y = -0.42;
    water.receiveShadow = true;
    this.scene.add(water);
    this.addScenery();
  }

  /** A darker rim of land with trees and rocks. Nothing can be built there. */
  private addScenery(): void {
    const dark = paint('#47653f', { roughness: 1 });
    const half = 17, middle = W / 2 - half / 2;
    for (const s of [-1, 1]) {
      const slab = add(this.scene, box, dark, s * (middle + RIM / 2), -0.6, 0);
      slab.scale.set(half + RIM, 1, H + RIM * 2);
      slab.castShadow = false;
    }
    const kinds = ['treeLarge', 'treeSmall', 'treeLarge', 'rocksSmall', 'treeSmall', 'rocksLarge'] as const;
    const spots: [number, number][] = [];
    for (let x = -2; x < 17; x += 3) spots.push([x, -2.2 + (x % 2) * 0.5]);
    for (let y = 1; y < H + 1; y += 3) spots.push([-2.2 + (y % 2) * 0.6, y]);
    spots.forEach(([x, y], i) => {
      for (const flip of [x, W - 1 - x]) {
        const plant = this.models.make(kinds[i % kinds.length], 'nature');
        plant.position.set(px(flip), -0.1, pz(y));
        plant.rotation.y = i * 1.3;
        this.scene.add(plant);
      }
    });
  }

  /** Backs the camera off until the whole board just fits, centred in the space given. */
  fit(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    const corners = [-1, 1].flatMap(sx => [-1, 1].map(sz => new THREE.Vector3(sx * (W / 2 + 0.8), 0, sz * (H / 2 + 0.8))));
    let look = 0;
    for (let away = 20; away < 200; away += 0.5) {
      this.camera.position.set(0, Math.sin(TILT) * away, look + Math.cos(TILT) * away);
      this.camera.lookAt(0, 0, look);
      this.camera.updateMatrixWorld();
      const seen = corners.map(c => c.clone().project(this.camera));
      const ys = seen.map(p => p.y), low = Math.min(...ys), high = Math.max(...ys);
      if (seen.every(p => Math.abs(p.x) < 0.99) && low > -0.98 && high < 0.98) break;
      look -= ((low + high) / 2) * away * 0.2; // nudge until the board is centred
    }
  }

  /** Forgets everything drawn, for a new match. */
  reset(): void { this.drawn = new Uint8Array(0); }

  private rebuild(match: Match): void {
    const { board } = match;
    const fresh = this.drawn.length === 0;
    if (fresh) this.cannons.clear();
    this.drawn = board.cells.slice();
    const out = outside(board, this.rules.cornersCountAsClosed);
    const spot = new THREE.Matrix4();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = at(x, y), water = board.cells[i] === Cell.WATER;
      spot.makeScale(water ? 0.0001 : 1, 1, 1).setPosition(px(x), water ? -9 : -0.5, pz(y));
      const color = new THREE.Color('#6f8f58');
      if (!out[i] && board.cells[i] !== Cell.WALL) color.set(SAFE_LAND[sideOf(x)]);
      this.ground.setMatrixAt(i, spot);
      this.ground.setColorAt(i, color.offsetHSL(0, 0, (x + y) % 2 ? 0.014 : -0.014));
    }
    this.ground.instanceMatrix.needsUpdate = true;
    this.ground.instanceColor!.needsUpdate = true;

    this.walls.clear();
    const wall = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H && board.cells[at(x, y)] === Cell.WALL;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!wall(x, y)) continue;
      const n = wall(x, y - 1), s = wall(x, y + 1), e = wall(x + 1, y), w = wall(x - 1, y), count = +n + +s + +e + +w;
      let piece: 'wall' | 'corner' | 'post' = 'post', turn = 0;
      if (count === 2 && n && s) piece = 'wall';
      else if (count === 2 && e && w) { piece = 'wall'; turn = Math.PI / 2; }
      else if (count === 2) { piece = 'corner'; turn = s && w ? 0 : s && e ? Math.PI / 2 : n && e ? Math.PI : -Math.PI / 2; }
      const part = this.models.make(piece, sideOf(x));
      part.position.set(px(x), 0, pz(y));
      part.rotation.y = turn;
      part.scale.y = WALL_HEIGHT;
      this.walls.add(part);
    }

    if (this.flags.length === 0) for (const c of board.castles) {
      const castle = new THREE.Group();
      const stack = (piece: 'base' | 'mid' | 'roof' | 'flag', y: number, wide: number, tall: number): THREE.Object3D => {
        const part = this.models.make(piece, c.side);
        part.position.y = y;
        part.scale.set(wide, tall, wide);
        castle.add(part);
        return part;
      };
      stack('base', 0, 1.9, 0.7);
      if (c.home) stack('mid', 0.7, 1.4, 0.5);
      const top = c.home ? 1.2 : 0.7;
      stack('roof', top, 1.4, 0.7);
      const flag = stack('flag', top + 0.85, 1.4, 0.9);
      flag.rotation.y = Math.PI / 2;
      castle.position.set(px(c.x) + 0.5, 0, pz(c.y) + 0.5);
      this.scene.add(castle);
      this.flags.push(flag);
    }
    this.walledCastles = board.castles.map(c => isWalledIn(out, c.x, c.y));

    for (let i = this.cannons.children.length; i < board.cannons.length; i++) {
      const c = board.cannons[i], cannon = makeCannon(c.side);
      cannon.position.set(px(c.x) + 0.5, 0, pz(c.y) + 0.5);
      cannon.scale.setScalar(this.calm ? 1 : 0.3);
      this.cannons.add(cannon);
    }
  }

  draw(match: Match, playing: boolean, dt: number): void {
    const { board } = match;
    if (this.drawn.length !== board.cells.length || board.cells.some((c, i) => c !== this.drawn[i])) this.rebuild(match);
    const ease = this.calm ? 1 : 1 - Math.exp(-dt * 26);
    this.flags.forEach((flag, i) => { flag.visible = this.walledCastles[i]; });
    for (const cannon of this.cannons.children) cannon.scale.setScalar(THREE.MathUtils.lerp(cannon.scale.x, 1, ease * 0.6));
    match.players.forEach((p, side) => {
      const { group, ghost, cross } = this.markers[side];
      group.visible = playing && match.phase === 'cannons' && p.left > 0;
      const ok = group.visible && canPlace(match, p.side, p.x, p.y, this.rules);
      ghost.visible = ok;
      cross.visible = !ok;
      const x = px(p.x) + 0.5, z = pz(p.y) + 0.5;
      const far = Math.hypot(group.position.x - x, group.position.z - z) > 6;
      group.position.x = far ? x : THREE.MathUtils.lerp(group.position.x, x, ease);
      group.position.z = far ? z : THREE.MathUtils.lerp(group.position.z, z, ease);
    });
    this.renderer.render(this.scene, this.camera);
  }
}
