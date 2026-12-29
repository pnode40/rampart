// Draws the match with three.js. It reads the board and never changes it or decides a rule.
import * as THREE from 'three';
import { Cell, H, W, at, isWalledIn, outside, riverAt, sideOf, type Board, type Shapes, type Side } from './game/board';
import { canPlace, type Ball, type Match, type Rules } from './game/match';
import { canBuild, heldCells } from './game/rebuild';
import { ballHeight, ballShadow, ballSize } from './arc';
import { Effects } from './effects';
import { Forest, GROWN } from './forest';
import { makeLand, type Land } from './land';
import type { Models } from './models';
import { cornersOf } from './game/shapes';
import { RAISED, STONE, WALL_HEIGHT, Walls, makeCannon, makeCastle, type Tops, type WallSquare } from './teams';

export const TEAM = ['#5f78f0', '#e8503f'] as const;
/** Walled-in land. Red's is a cool red, because only fire may look orange. */
const SAFE_LAND = ['#6d8fc4', '#b5566c'] as const;
const TOP = WALL_HEIGHT + 0.05; // just above a wall
const TILT = 0.92; // how steeply the camera looks down, in radians. Steeper hides how tall things are
const LOWERED = 0.16; // and an empty one down
const SIDE_ROOM = 1.3; // squares of land that show left and right of the board
const STANDING = 0.7; // room on the screen for what stands on the top row, in squares
const AWAY = 100; // how far off the camera is. It changes nothing you see, as long as it clears everything
const px = (x: number): number => x - W / 2 + 0.5;
const pz = (y: number): number => y - H / 2 + 0.5;

const BALLS = 160; // drawn at once: far more than can be in the air

const box = new THREE.BoxGeometry(1, 1, 1);
const paint = (color: string, more: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...more });

function add(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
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

/** Crosshairs and landing marks. Neither colour is on the board anywhere else. */
export const AIM = ['#19f3ff', '#ff3df0'] as const;
/** How wide and how tall the light round a wall square is. It has to be bigger than what stands there, or it is hidden inside. */
const LIT = { straight: [1.1, 1.47], tower: [1.36, 1.9], corner: [1.5, 2.6] } as const;
const litShape = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const flatShape = <T extends THREE.BufferGeometry>(g: T): T => g.rotateX(-Math.PI / 2) as T;

/**
 * Where a side aims. The ring sits exactly on the aim. The square the ball will hit is marked too: a wall
 * lights up, and anything else, which cannot break, gets a cross.
 */
function makeAim(side: Side): { ring: THREE.Group; lit: THREE.Group; miss: THREE.Group } {
  const over = { depthTest: false, transparent: true };
  const color = new THREE.MeshBasicMaterial({ color: AIM[side], ...over }), dark = new THREE.MeshBasicMaterial({ color: '#0b0d16', ...over });
  const ring = new THREE.Group(), lit = new THREE.Group(), miss = new THREE.Group();
  const flat = (parent: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, order: number, turn = 0): THREE.Mesh => {
    const mesh = new THREE.Mesh(flatShape(geometry), material);
    mesh.rotation.y = turn;
    mesh.renderOrder = order;
    parent.add(mesh);
    return mesh;
  };
  flat(ring, new THREE.RingGeometry(0.86, 1.4, 40), dark, 6);
  flat(ring, new THREE.RingGeometry(0.98, 1.28, 40), color, 7);
  for (const [x, z] of [[0, 1.5], [0, -1.5], [1.5, 0], [-1.5, 0]]) {
    flat(ring, new THREE.PlaneGeometry(x ? 0.74 : 0.42, x ? 0.42 : 0.74), dark, 6).position.set(x, 0, z);
    flat(ring, new THREE.PlaneGeometry(x ? 0.62 : 0.22, x ? 0.22 : 0.62), color, 7).position.set(x, 0, z);
  }
  // Its sides are hidden by a wall in front, as the wall's own are, so it never seems to light two. Its top always shows, even behind a tower.
  flat(lit, new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: AIM[side], ...over, opacity: 0.55 }), 4).position.y = 1;
  lit.add(new THREE.Mesh(litShape, new THREE.MeshBasicMaterial({ color: AIM[side], transparent: true, opacity: 0.72, depthWrite: false })));
  for (const s of [-1, 1]) {
    flat(lit, new THREE.PlaneGeometry(1, 0.11), dark, 5).position.set(0, 1, s * 0.45);
    flat(lit, new THREE.PlaneGeometry(0.11, 1), dark, 5).position.set(s * 0.45, 1, 0);
    flat(miss, new THREE.PlaneGeometry(1.1, 0.34), dark, 4, s * Math.PI / 4);
    flat(miss, new THREE.PlaneGeometry(0.98, 0.18), color, 5, s * Math.PI / 4);
  }
  return { ring, lit, miss };
}

/** Marks where every ball in the air will land, in the colour of the side that fired it: a tint on a wall, a dot on anything else. */
function makeLanding(side: Side): { walls: THREE.InstancedMesh; tops: THREE.InstancedMesh; dots: THREE.InstancedMesh; rims: THREE.InstancedMesh } {
  const many = (shape: THREE.BufferGeometry, material: THREE.Material, order: number): THREE.InstancedMesh => {
    const mesh = new THREE.InstancedMesh(shape, material, BALLS);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.renderOrder = order;
    return mesh;
  };
  const over = { depthTest: false, transparent: true };
  return {
    walls: many(litShape, new THREE.MeshBasicMaterial({ color: AIM[side], transparent: true, opacity: 0.38, depthWrite: false }), 1),
    tops: many(flatShape(new THREE.PlaneGeometry(1, 1)).translate(0, 1, 0), new THREE.MeshBasicMaterial({ color: AIM[side], ...over, opacity: 0.35 }), 1),
    rims: many(flatShape(new THREE.CircleGeometry(0.36, 20)), new THREE.MeshBasicMaterial({ color: '#0b0d16', ...over }), 2),
    dots: many(flatShape(new THREE.CircleGeometry(0.25, 20)), new THREE.MeshBasicMaterial({ color: AIM[side], ...over }), 3),
  };
}

const MOST_SQUARES = 5;
const solid = STONE.map(shades => new THREE.MeshStandardMaterial({ color: shades[3], roughness: 1, transparent: true, opacity: 0.9 }));
const blocked = new THREE.MeshStandardMaterial({ color: '#ff1f3a', emissive: '#a00018', roughness: 1, transparent: true, opacity: 0.8 });

/** The wall piece a side is holding: a block and a team-coloured frame for each square. */
function makePiece(side: Side): { group: THREE.Group; squares: { block: THREE.Mesh; frame: THREE.Group; cross: THREE.Group }[] } {
  const group = new THREE.Group();
  const line = new THREE.MeshBasicMaterial({ color: new THREE.Color(TEAM[side]), depthTest: false, transparent: true });
  const white = new THREE.MeshBasicMaterial({ color: '#fff', depthTest: false, transparent: true });
  const squares = Array.from({ length: MOST_SQUARES }, () => {
    const block = add(group, box, solid[side], 0, WALL_HEIGHT / 2, 0);
    block.scale.set(0.9, WALL_HEIGHT, 0.9);
    const frame = new THREE.Group(), cross = new THREE.Group();
    for (const s of [-1, 1]) {
      const a = add(frame, box, line, 0, TOP, s * 0.44), b = add(frame, box, line, s * 0.44, TOP, 0);
      a.scale.set(1, 0.04, 0.13);
      b.scale.set(0.13, 0.04, 1);
      const arm = add(cross, box, white, 0, TOP + 0.02, 0);
      arm.scale.set(0.9, 0.04, 0.14);
      arm.rotation.y = s * Math.PI / 4;
      a.renderOrder = b.renderOrder = 5;
      arm.renderOrder = 6;
    }
    for (const part of [frame, cross]) part.traverse(o => { o.castShadow = o.receiveShadow = false; });
    group.add(frame, cross);
    return { block, frame, cross };
  });
  return { group, squares };
}

const floor = paint('#fff', { roughness: 1 }); // each square has its own colour
/** Burnt ground: dark in the middle, fading out, so it blends into the grass. Each hit lays one more on top. */
function makeScorch(): THREE.MeshBasicMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d')!, fade = pen.createRadialGradient(32, 32, 6, 32, 32, 32);
  fade.addColorStop(0, 'rgba(38, 30, 24, 0.36)');
  fade.addColorStop(0.6, 'rgba(38, 30, 24, 0.24)');
  fade.addColorStop(1, 'rgba(38, 30, 24, 0)');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
}
const scorchShape = new THREE.PlaneGeometry(1.35, 1.35).rotateX(-Math.PI / 2);
const benched = paint('#8b8f98'); // a cannon that sits out

const ballShape = new THREE.SphereGeometry(0.42, 20, 14);
/** Iron that reads as round from straight above: a bright spot towards the light, a dark middle and a pale edge. Painted, so no lamp is needed. */
function makeIron(): THREE.MeshMatcapMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const pen = canvas.getContext('2d')!;
  const round = (x: number, y: number, from: number, to: number, stops: [number, string][]): void => {
    const shade = pen.createRadialGradient(x, y, from, x, y, to);
    for (const [at, color] of stops) shade.addColorStop(at, color);
    pen.fillStyle = shade;
    pen.fillRect(0, 0, 128, 128);
  };
  round(48, 44, 0, 84, [[0, '#8d97ab'], [0.45, '#353b4a'], [1, '#14161e']]);
  round(64, 64, 46, 64, [[0, 'rgba(214,224,240,0)'], [1, 'rgba(214,224,240,0.9)']]);
  round(44, 40, 0, 18, [[0, '#ffffff'], [1, 'rgba(255,255,255,0)']]);
  const matcap = new THREE.CanvasTexture(canvas);
  matcap.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshMatcapMaterial({ matcap });
}
const TRAIL_SECONDS = 0.05; // between puffs of smoke
const spotShape = new THREE.CircleGeometry(0.55, 28).rotateX(-Math.PI / 2), grey = new THREE.Color();
const FIRE_JOLT = 0.12, CASTLE_JOLT = 0.2; // how far the picture jumps, in squares, when a fire starts or a castle's walls are opened

export class View {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  /** A flat view, like the original: every square is the same size, near or far. */
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 300);
  /** Everything that depends on which board is played: made again for each match. */
  private field = new THREE.Group();
  private land: Land | null = null;
  /** Coloured floor on walled-in land. */
  private ground!: THREE.InstancedMesh;
  private scorch!: THREE.InstancedMesh;
  private scorched = makeScorch();
  private walls!: Walls;
  private tops!: Tops;
  /** The wall squares with a corner tower. */
  private corners = new Set<number>();
  private cannons = new THREE.Group();
  private flags: THREE.Object3D[] = [];
  private markers = ([0, 1] as const).map(makeMarker);
  private aims = ([0, 1] as const).map(makeAim);
  private landings = ([0, 1] as const).map(makeLanding);
  private pieces = ([0, 1] as const).map(makePiece);
  private balls = new THREE.InstancedMesh(ballShape, makeIron(), BALLS);
  /** A dark spot straight below each ball. The sun's own shadow falls far to the side of a high ball. It darkens what is under it by its own colour. */
  private spots = new THREE.InstancedMesh(spotShape, new THREE.MeshBasicMaterial({ blending: THREE.MultiplyBlending, premultipliedAlpha: true, transparent: true, depthTest: false }), BALLS);
  private puffed = new WeakMap<Ball, number>();
  private forest: Forest | null = null;
  private effects: Effects;
  private size: [number, number] = [1, 1];
  /** The walls drawn see-through, as a text to spot changes. */
  private faded = '';
  private home = new THREE.Vector3();
  private drawn: Uint8Array = new Uint8Array(0);
  private walledCastles: boolean[] = [];

  constructor(canvas: HTMLCanvasElement, private models: Models, private rules: Rules, private calm: boolean) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.scene.background = new THREE.Color('#3f5a33');
    this.scene.add(new THREE.HemisphereLight('#d6e6ff', '#5b5040', 1.9));
    const sun = new THREE.DirectionalLight('#fff0d4', 2.6);
    sun.position.set(-20, 52, 24);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 34, bottom: -34, near: 1, far: 120 });
    sun.shadow.normalBias = 0.03;
    this.effects = new Effects(calm);
    this.balls.frustumCulled = this.spots.frustumCulled = false;
    this.scene.add(sun, this.field, this.cannons, this.balls, this.spots, this.effects.group, ...this.markers.map(m => m.group), ...this.pieces.map(p => p.group), ...this.aims.flatMap(a => [a.ring, a.lit, a.miss]), ...this.landings.flatMap(l => [l.walls, l.tops, l.rims, l.dots]));

    this.start();
  }

  /** Forgets everything drawn and gets ready for a match on the board now in use. */
  start(shapes: Shapes = ['square', 'square'], tops: Tops = ['pointed', 'plain']): void {
    this.tops = tops;
    this.drawn = new Uint8Array(0);
    this.effects.clear();
    this.flags = [];
    this.ground?.dispose();
    this.scorch?.dispose();
    this.land?.dispose();
    this.walls?.dispose();
    this.forest?.dispose();
    this.forest = null;
    this.field.clear();
    this.ground = new THREE.InstancedMesh(box, floor, W * H);
    this.ground.receiveShadow = true;
    this.ground.frustumCulled = false;
    this.scorch = new THREE.InstancedMesh(scorchShape, this.scorched, W * H * this.rules.hitsToFire);
    this.scorch.frustumCulled = false;
    this.scorch.count = 0;
    this.land = makeLand(this.renderer, shapes);
    this.walls = new Walls(W * H, tops);
    this.field.add(this.land.mesh, this.ground, this.scorch, this.walls.group);
    this.addScenery();
    this.fit(...this.size);
  }

  /** Trees and rocks around the board, where nothing can be built. */
  private addScenery(): void {
    const kinds = ['treeLarge', 'treeSmall', 'treeLarge', 'rocksSmall', 'treeSmall', 'rocksLarge'] as const;
    const spots: [number, number][] = [];
    for (let x = 1; x < riverAt(0)[0] - 1; x += 3) spots.push([x, -4.6]); // only a tall window shows these
    for (let y = 1; y < H + 1; y += 3) spots.push([-1.25, y]);
    spots.forEach(([x, y], i) => {
      for (const flip of [x, W - 1 - x]) {
        const plant = this.models.make(kinds[i % kinds.length], 'nature');
        plant.position.set(px(flip), 0, pz(y));
        plant.rotation.y = i * 1.3;
        plant.scale.setScalar(GROWN);
        this.field.add(plant);
      }
    });
  }

  /** Zooms so the whole board just fits, with a narrow rim of scenery around it. */
  fit(width: number, height: number): void {
    this.size = [width, height];
    this.renderer.setSize(width, height, false);
    // The tilt squeezes the board's depth; what stands on the top row needs a little more room.
    const wide = W + SIDE_ROOM * 2, tall = (H + 1) * Math.sin(TILT) + STANDING;
    const pixels = Math.min(width / wide, height / tall), halfWide = width / pixels / 2, halfTall = height / pixels / 2;
    Object.assign(this.camera, { left: -halfWide, right: halfWide, top: halfTall, bottom: -halfTall });
    this.camera.updateProjectionMatrix();
    const up = STANDING / 2 / Math.cos(TILT);
    this.home.set(0, up + Math.sin(TILT) * AWAY, Math.cos(TILT) * AWAY);
    this.camera.position.copy(this.home);
    this.camera.lookAt(0, up, 0);
  }

  /** Shows what happened in one step of the rules. */
  react(match: Match): void {
    for (const e of match.events) {
      if (e.kind === 'regroup') this.effects.clear(); // loose rubble goes before the rebuild
      else if (e.kind === 'fired') {
        const cannon = this.cannons.children[e.cannon];
        if (!cannon) continue;
        cannon.userData.kick = this.calm ? 0 : 0.45;
        const ahead = new THREE.Vector3(0, 1.1, 1.3).applyQuaternion(cannon.quaternion).add(cannon.position);
        this.effects.muzzle(ahead.x, ahead.y, ahead.z);
      } else if (e.kind === 'wallHit') this.effects.wall(px(e.x), pz(e.y), e.side === 0 ? 1 : -1, ...this.litSize(match.board, e.x, e.y));
      else if (e.kind === 'groundHit' || e.kind === 'ignite') {
        this.effects.ground(px(e.x), pz(e.y), e.side === 0 ? 1 : -1);
        if (e.kind === 'ignite') this.effects.jolt(FIRE_JOLT);
      }
      else if (e.kind === 'bounce') this.effects.bounce(px(e.x), pz(e.y));
    }
  }

  /** The squares, hits and fires together, to spot any change. */
  private static picture({ cells, hits, burning }: Match['board']): Uint8Array {
    const all = new Uint8Array(cells.length * 3);
    all.set(cells); all.set(hits, cells.length); all.set(burning, cells.length * 2);
    return all;
  }

  private rebuild(match: Match, now: Uint8Array): void {
    const { board } = match;
    const fresh = this.drawn.length === 0;
    if (fresh) this.cannons.clear();
    if (!this.forest) this.field.add((this.forest = new Forest(this.models, board, match.seed)).group);
    this.forest.clearFor(board);
    this.drawn = now;
    const out = outside(board, this.rules.cornersCountAsClosed);
    const spot = new THREE.Matrix4();
    let tiles = 0, burns = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = at(x, y);
      if (!out[i] && board.cells[i] !== Cell.WALL && board.cells[i] !== Cell.WATER) {
        this.ground.setMatrixAt(tiles, spot.makeTranslation(px(x), -0.485, pz(y)));
        this.ground.setColorAt(tiles++, new THREE.Color(SAFE_LAND[sideOf(x, y)]).offsetHSL(0, 0, (x + y) % 2 ? 0.014 : -0.014));
      }
      // Each hit scorches the ground a little more, so a coming fire can be seen.
      for (let n = 0; n < Math.min(board.hits[i], this.rules.hitsToFire); n++) {
        this.scorch.setMatrixAt(burns++, spot.makeTranslation(px(x), 0.03 + n * 0.002, pz(y)));
      }
    }
    this.ground.count = tiles;
    this.scorch.count = burns;
    this.scorch.instanceMatrix.needsUpdate = true;
    this.ground.instanceMatrix.needsUpdate = true;
    if (this.ground.instanceColor) this.ground.instanceColor.needsUpdate = true;

    this.drawWalls(board);
    if (this.flags.length === 0) this.drawCastles(board);
    const walled = board.castles.map(c => isWalledIn(out, c.x, c.y));
    if (!fresh && walled.some((safe, i) => !safe && this.walledCastles[i])) this.effects.jolt(CASTLE_JOLT);
    this.walledCastles = walled;

    for (let i = this.cannons.children.length; i < board.cannons.length; i++) {
      const c = board.cannons[i], cannon = makeCannon(c.side);
      cannon.position.set(px(c.x) + 0.5, 0, pz(c.y) + 0.5);
      cannon.scale.setScalar(this.calm ? 1 : 0.3);
      this.cannons.add(cannon);
    }
  }

  /** Every wall square, with the ones in the way see-through. */
  private drawWalls(board: Board): void {
    const faded = new Set(this.faded.split(' ')), squares: WallSquare[] = [];
    const closed = this.rules.cornersCountAsClosed;
    const wall = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H && board.cells[at(x, y)] === Cell.WALL;
    const standing: [number, number][] = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (wall(x, y)) standing.push([x, y]);
    this.corners = new Set(cornersOf(standing, closed).map(([x, y]) => at(x, y)));
    for (const [x, y] of standing) {
      squares.push({
        corner: this.corners.has(at(x, y)),
        x: px(x), z: pz(y), side: sideOf(x, y), seeThrough: faded.has(String(at(x, y))),
        n: wall(x, y - 1), s: wall(x, y + 1), e: wall(x + 1, y), w: wall(x - 1, y),
        se: closed && wall(x + 1, y + 1) && !wall(x + 1, y) && !wall(x, y + 1),
        sw: closed && wall(x - 1, y + 1) && !wall(x - 1, y) && !wall(x, y + 1),
      });
    }
    this.walls.draw(squares);
  }

  private drawCastles(board: Board): void {
    for (const c of board.castles) {
      const upper = c.side === 0 ? c.y < H / 2 : c.y >= H / 2; // the board is the same turned halfway round
      const { group: castle, flagAt } = makeCastle(c.side, c.home ? 'home' : upper ? 'keep' : 'manor', this.tops[c.side]), flag = this.models.make('flag', c.side);
      flag.position.y = flagAt;
      flag.scale.set(1.2, 0.8, 1.2);
      flag.rotation.y = Math.PI / 2;
      castle.add(flag);
      castle.position.set(px(c.x) + 0.5, 0, pz(c.y) + 0.5);
      this.field.add(castle);
      this.flags.push(flag);
    }
  }

  /** The walls just in front of what each side is holding, which would hide the squares behind them. */
  private inTheWay(match: Match): string {
    const { board, phase } = match, found = new Set<number>();
    for (const p of match.players) {
      const cells = phase === 'regroup' || phase === 'rebuild' ? heldCells(match, p.side) ?? []
        : phase === 'cannons' && p.left > 0 ? [[p.x, p.y + 1], [p.x + 1, p.y + 1]] : [];
      for (const [x, y] of cells) {
        if (y + 1 < H && board.cells[at(x, y + 1)] === Cell.WALL) found.add(at(x, y + 1));
        if (y + 2 < H && this.corners.has(at(x, y + 2))) found.add(at(x, y + 2)); // a corner tower hides two squares
      }
    }
    return [...found].sort((a, b) => a - b).join(' ');
  }

  /** The size of the light round a wall: a straight piece is slimmer and lower than a tower. */
  private litSize(board: Board, x: number, y: number): readonly [number, number] {
    const wall = (a: number, b: number): boolean => a >= 0 && b >= 0 && a < W && b < H && board.cells[at(a, b)] === Cell.WALL;
    if (this.corners.has(at(x, y))) return LIT.corner;
    const [n, s, e, w] = [wall(x, y - 1), wall(x, y + 1), wall(x + 1, y), wall(x - 1, y)];
    return n === s && e === w && n !== e ? LIT.straight : LIT.tower;
  }

  /** For the checks: what is on screen now, read back from the drawn marks. */
  marks(): { aims: { shown: boolean; ring: [number, number]; lit: [number, number] | null; miss: [number, number] | null }[]; landings: { side: number; x: number; y: number }[]; flashes: [number, number][]; camera: [number, number]; shadows: { size: number; light: number }[] } {
    const cell = (o: THREE.Object3D): [number, number] => [o.position.x + W / 2 - 0.5, o.position.z + H / 2 - 0.5];
    const m = new THREE.Matrix4(), v = new THREE.Vector3();
    return {
      aims: this.aims.map(({ ring, lit, miss }) => ({ shown: ring.visible, ring: [ring.position.x + W / 2, ring.position.z + H / 2], lit: lit.visible ? cell(lit) : null, miss: miss.visible ? cell(miss) : null })),
      landings: this.landings.flatMap(({ dots }, side) => Array.from({ length: dots.count }, (_, i) => { dots.getMatrixAt(i, m); v.setFromMatrixPosition(m); return { side, x: v.x + W / 2 - 0.5, y: v.z + H / 2 - 0.5 }; })),
      flashes: this.effects.flashes.map(f => [f.x + W / 2 - 0.5, f.z + H / 2 - 0.5]),
      camera: [this.camera.position.x - this.home.x, this.camera.position.z - this.home.z],
      shadows: Array.from({ length: this.spots.count }, (_, i) => { this.spots.getMatrixAt(i, m); this.spots.getColorAt(i, grey); return { size: m.elements[0], light: grey.r }; }),
    };
  }

  /** `ahead` is the time since the last rule step, so balls move evenly on any screen. */
  draw(match: Match, playing: boolean, dt: number, ahead: number): void {
    const { board } = match;
    const now = View.picture(board);
    const faded = playing ? this.inTheWay(match) : '', changed = faded !== this.faded;
    this.faded = faded;
    if (now.length !== this.drawn.length || now.some((c, i) => c !== this.drawn[i])) this.rebuild(match, now);
    else if (changed) this.drawWalls(board);
    const ease = this.calm ? 1 : 1 - Math.exp(-dt * 26);
    this.flags.forEach((flag, i) => { flag.visible = this.walledCastles[i]; });
    const fighting = playing && (match.phase === 'ready' || match.phase === 'battle');
    this.cannons.children.forEach((cannon, i) => {
      cannon.scale.setScalar(THREE.MathUtils.lerp(cannon.scale.x, 1, ease * 0.6));
      const c = board.cannons[i], barrel = cannon.getObjectByName('barrel')!;
      if (cannon.userData.benched !== !c.active) {
        cannon.userData.benched = !c.active;
        cannon.traverse(o => {
          if (!(o instanceof THREE.Mesh)) return;
          o.userData.own ??= o.material;
          o.material = c.active ? o.userData.own : benched;
        });
      }
      const loaded = (!fighting && c.active) || (c.active && c.reload < 0.25);
      barrel.rotation.x = THREE.MathUtils.lerp(barrel.rotation.x, loaded ? RAISED : LOWERED, ease * 0.4);
      cannon.userData.kick = THREE.MathUtils.lerp(cannon.userData.kick ?? 0, 0, ease * 0.3);
      barrel.position.z = -cannon.userData.kick;
      const p = match.players[c.side], home = c.side === 0 ? Math.PI / 2 : -Math.PI / 2;
      const turn = fighting ? Math.atan2(p.aimX - (c.x + 1), p.aimY - (c.y + 1)) : home;
      cannon.rotation.y = THREE.MathUtils.lerp(cannon.rotation.y, turn, ease * 0.5);
    });
    this.balls.count = this.spots.count = Math.min(BALLS, match.balls.length);
    const at3 = new THREE.Matrix4();
    /** How high a mark lies on a square that is not a wall. */
    const height = (x: number, y: number): number => ({ [Cell.CASTLE]: 1.2, [Cell.CANNON]: 0.8 } as Record<number, number>)[board.cells[at(x, y)]] ?? 0.05;
    match.balls.slice(0, BALLS).forEach((b, i) => {
      const distance = Math.hypot(b.x + 0.5 - b.fromX, b.y + 0.5 - b.fromY);
      const where = (time: number): [number, number, number] => {
        const part = Math.min(1, time / b.flight);
        return [THREE.MathUtils.lerp(b.fromX - W / 2, px(b.x), part), ballHeight(part, distance), THREE.MathUtils.lerp(b.fromY - H / 2, pz(b.y), part)];
      };
      const [x, y, z] = where(b.time + ahead), size = ballSize(y);
      this.balls.setMatrixAt(i, at3.makeScale(size, size, size).setPosition(x, y, z));
      const { size: wide, light } = ballShadow(y);
      this.spots.setMatrixAt(i, at3.makeScale(wide, 1, wide).setPosition(x, 0.06, z));
      this.spots.setColorAt(i, grey.setRGB(light, light, light, THREE.SRGBColorSpace));
      if (this.calm) return;
      let puffed = this.puffed.get(b) ?? 0;
      for (; puffed + TRAIL_SECONDS <= b.time; puffed += TRAIL_SECONDS) this.effects.trail(...where(puffed));
      this.puffed.set(b, puffed);
    });
    this.spots.instanceMatrix.needsUpdate = true;
    if (this.spots.instanceColor) this.spots.instanceColor.needsUpdate = true;
    this.balls.instanceMatrix.needsUpdate = true;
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
    this.pieces.forEach(({ group, squares }, side) => {
      const p = match.players[side], cells = playing && (match.phase === 'regroup' || match.phase === 'rebuild') ? heldCells(match, p.side) : null;
      group.visible = !!cells;
      if (!cells) return;
      const ok = canBuild(board, p.side, cells);
      squares.forEach(({ block, frame, cross }, i) => {
        const cell = cells[i];
        block.visible = frame.visible = !!cell;
        cross.visible = !!cell && !canBuild(board, p.side, [cell]);
        if (!cell) return;
        block.material = ok ? solid[side] : blocked;
        for (const part of [block, frame, cross]) { part.position.x = cell[0] - p.x; part.position.z = cell[1] - p.y; }
      });
      const x = px(p.x), z = pz(p.y), far = Math.hypot(group.position.x - x, group.position.z - z) > 6;
      group.position.x = far ? x : THREE.MathUtils.lerp(group.position.x, x, ease);
      group.position.z = far ? z : THREE.MathUtils.lerp(group.position.z, z, ease);
    });
    this.aims.forEach(({ ring, lit, miss }, side) => {
      const p = match.players[side], x = Math.floor(p.aimX), y = Math.floor(p.aimY), wall = board.cells[at(x, y)] === Cell.WALL;
      ring.visible = fighting;
      lit.visible = fighting && wall;
      miss.visible = fighting && !wall;
      // No easing: the ring is always exactly where the ball would go.
      // It lies at one height on every kind of wall, and just above grass, so it does not hop as it crosses them.
      const [wide, tall] = this.litSize(board, x, y);
      ring.position.set(p.aimX - W / 2, wall ? 0.9 : height(x, y) + 0.3, p.aimY - H / 2);
      lit.position.set(px(x), 0, pz(y));
      lit.scale.set(wide, tall, wide);
      miss.position.set(px(x), height(x, y), pz(y));
    });
    this.landings.forEach(({ walls, tops, rims, dots }, side) => {
      walls.count = tops.count = rims.count = dots.count = 0;
      for (const b of match.balls.slice(0, BALLS)) {
        if (b.side !== side) continue;
        const wall = board.cells[at(b.x, b.y)] === Cell.WALL;
        const [wide, tall] = this.litSize(board, b.x, b.y);
        at3.makeTranslation(px(b.x), wall ? tall : height(b.x, b.y), pz(b.y));
        rims.setMatrixAt(rims.count++, at3);
        dots.setMatrixAt(dots.count++, at3);
        if (!wall) continue;
        at3.makeScale(wide, tall, wide).setPosition(px(b.x), 0, pz(b.y));
        for (const m of [walls, tops]) m.setMatrixAt(m.count++, at3);
      }
      for (const m of [walls, tops, rims, dots]) m.instanceMatrix.needsUpdate = true;
    });
    const fires: { x: number; z: number }[] = [];
    board.burning.forEach((on, i) => { if (on) fires.push({ x: px(i % W), z: pz(Math.floor(i / W)) }); });
    if (!this.calm) this.land?.flow(dt);
    const shake = this.effects.move(dt, fires);
    this.camera.position.set(this.home.x + shake.x, this.home.y, this.home.z + shake.z);
    this.renderer.render(this.scene, this.camera);
  }
}
