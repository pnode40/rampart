// What makes the two sides look different: castles, walls and cannons, built and painted in code.
// Red is square: big rough blocks of warm stone, red roofs, square towers, banners, iron gates, timber,
// short bronze cannons on low carriages.
// Blue is round: small neat bricks of cool grey stone, pointed blue roofs with gold tips, round towers,
// ivy, arched blue doors, long iron cannons on big wheels.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Side } from './game/board';

const RED: Side = 1;
const TEXELS = 16; // painted dots to a square, few enough to look like pixel art
const SHEET = 32; // dots across one painted picture, so it repeats every 2 squares

/** Shades of each side's stone, from the gaps between blocks to the lightest block. */
export const STONE = [['#6f7a8c', '#97a3b5', '#a9b4c4', '#bcc6d3'], ['#8f7955', '#c4a878', '#d3b98a', '#e2cb9f']] as const;
const ROOF = [['#24407f', '#3560b4', '#4474cc', '#5d8ce0'], ['#7a1a1e', '#a92a2c', '#c23a38', '#d5504a']] as const;

/** Paints a small picture dot by dot. The same picture every time, so both players see the same stone. */
function picture(paint: (dot: (x: number, y: number, w: number, h: number, color: string) => void, rnd: () => number) => void, across = SHEET): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = across;
  const pen = canvas.getContext('2d')!;
  let seed = 7;
  paint((x, y, w, h, color) => { pen.fillStyle = color; pen.fillRect(x, y, w, h); }, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}
const painted = (map: THREE.Texture, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.95, ...more });
const plain = (color: string, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...more });

/** The size of one block in dots, across and up: Blue lays small neat bricks, Red big rough blocks. */
const BRICK = [[4, 3], [16, 8]] as const;
/** Rows of blocks, each row shifted by half a block. */
const masonry = (side: Side) => picture((dot, rnd) => {
  const [gap, ...blocks] = STONE[side], [wide, tall] = BRICK[side];
  dot(0, 0, SHEET, SHEET, gap);
  for (let row = 0; row < Math.ceil(SHEET / tall); row++) for (let n = 0; n < SHEET / wide; n++) {
    const x = n * wide + (row % 2) * (wide / 2), color = blocks[Math.floor(rnd() * blocks.length)];
    for (const wrap of [x, x - SHEET]) {
      dot(wrap, row * tall, wide - 1, tall - 1, color);
      if (side !== RED) continue;
      dot(wrap, row * tall, wide - 1, 1, blocks[2]); // the lit top of a block
      dot(wrap, row * tall + tall - 2, wide - 1, 1, blocks[0]);
      for (let chip = 0; chip < 3; chip++) dot(wrap + 2 + chip * 5, row * tall + 2 + (n + chip) % 3, 2, 1, blocks[0]); // chisel marks
    }
  }
});
/** The walkway on top of a wall: big flat slabs. */
const slabs = (side: Side) => picture((dot, rnd) => {
  const [, dark, mid, light] = STONE[side];
  dot(0, 0, SHEET, SHEET, dark);
  for (let y = 0; y < SHEET; y += 8) for (let x = 0; x < SHEET; x += 8) dot(x, y, 7, 7, rnd() < 0.5 ? mid : light);
});
const shingles = (side: Side) => picture((dot, rnd) => {
  const [gap, ...tiles] = ROOF[side];
  dot(0, 0, SHEET, SHEET, gap);
  for (let row = 0; row < SHEET / 4; row++) for (let n = 0; n < SHEET / 4; n++) dot((n * 4 + (row % 2) * 2) % SHEET, row * 4, 3, 3, tiles[Math.floor(rnd() * tiles.length)]);
});
/** Red's gate is square, with an iron grille half down over dark wood. Blue's is an arched blue double door. */
const doors = [picture(dot => {
  dot(0, 0, 16, 16, '#8996a9');
  for (const [x, y, w] of [[5, 1, 6], [3, 2, 10], [2, 4, 12]]) dot(x, y, w, 16 - y, '#1c2c52');
  for (const [x, y, w] of [[6, 2, 4], [4, 3, 8], [3, 5, 10]]) dot(x, y, w, 16 - y, '#3f66b0');
  for (const x of [5, 10]) dot(x, 4, 1, 12, '#33559a');
  dot(7, 2, 2, 14, '#1c2c52');
  for (const x of [6, 9]) dot(x, 10, 1, 2, '#e6cf7a');
}, 16), picture(dot => {
  dot(0, 0, 16, 16, '#5a3a24');
  dot(2, 2, 12, 14, '#2a1a14');
  dot(2, 10, 12, 6, '#7a4a2a');
  for (const x of [3, 6, 9, 12]) dot(x, 2, 1, 11, '#8d929c');
  for (const y of [4, 8]) dot(2, y, 12, 1, '#8d929c');
}, 16)] as const;
/** Red's long banner: gold edge, white tower. */
const cloth = picture(dot => {
  dot(0, 0, 16, 16, '#e0bf62');
  dot(2, 0, 12, 14, '#b3262b');
  dot(5, 6, 6, 5, '#f4ead2');
  for (const x of [5, 7, 10]) dot(x, 4, x === 7 ? 2 : 1, 2, '#f4ead2');
  dot(7, 9, 2, 2, '#b3262b');
}, 16);
/** Blue's round window, like a flower of light blue glass. */
const glass = picture(dot => {
  dot(0, 0, 16, 16, '#24345c');
  for (const [x, y] of [[6, 1], [6, 11], [1, 6], [11, 6], [3, 3], [10, 3], [3, 10], [10, 10]]) dot(x, y, 4, 4, '#9fd4f5');
  dot(6, 6, 4, 4, '#f2f7ff');
}, 16);
const leaves = picture((dot, rnd) => {
  dot(0, 0, 16, 16, '#3d6b3a');
  for (let n = 0; n < 40; n++) dot(Math.floor(rnd() * 16), Math.floor(rnd() * 16), 2, 1, rnd() < 0.5 ? '#5a8f4c' : '#2c5230');
}, 16);

const stone = [painted(masonry(0)), painted(masonry(1))] as const;
const walk = [painted(slabs(0)), painted(slabs(1))] as const;
const roof = [painted(shingles(0)), painted(shingles(1))] as const;
const gate = [painted(doors[0]), painted(doors[1])] as const;
const banner = painted(cloth), rose = painted(glass), ivy = painted(leaves);
const gold = plain('#e0c065', { roughness: 0.45, metalness: 0.3 }), timber = plain('#6b432b');
const dark = plain('#20242e');
const tooth = [plain(STONE[0][3]), plain(STONE[1][3])] as const;

// ---- Shapes ------------------------------------------------------------------------------
/** Repeats the picture evenly over a shape, whatever its size. */
function spread(geometry: THREE.BufferGeometry, across: number, up: number): THREE.BufferGeometry {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * across * TEXELS / SHEET, uv.getY(i) * up * TEXELS / SHEET);
  return geometry;
}
function block(w: number, h: number, d: number): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(w, h, d), uv = geometry.attributes.uv;
  const sizes = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) { const [u, v] = sizes[Math.floor(i / 4)]; uv.setXY(i, uv.getX(i) * u * TEXELS / SHEET, uv.getY(i) * v * TEXELS / SHEET); }
  return geometry;
}
const drum = (r: number, h: number, sides = 18, top = r) => spread(new THREE.CylinderGeometry(top, r, h, sides), 2 * Math.PI * r, h);
const cone = (r: number, h: number, sides = 18) => spread(new THREE.ConeGeometry(r, h, sides), 2 * Math.PI * r, h * 1.4);

/** Flat sides with crisp edges, and level rows of tiles on each. */
function facets(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();
  const { position, normal, uv } = flat.attributes;
  for (let i = 0; i < uv.count; i++) {
    const nx = normal.getX(i), nz = normal.getZ(i), long = Math.hypot(nx, nz) || 1;
    uv.setXY(i, (position.getX(i) * nz - position.getZ(i) * nx) / long * TEXELS / SHEET, position.getY(i) * 1.5 * TEXELS / SHEET);
  }
  return flat;
}

/** A roof with four flat sides. */
const pyramid = (r: number, h: number) => facets(new THREE.ConeGeometry(r * Math.SQRT2, h, 4).rotateY(Math.PI / 4));

/** Collects parts and joins the ones that share a paint, so a whole castle is only a few things to draw. */
class Builder {
  private parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  /** x and z are the middle, y the bottom. */
  put(material: THREE.Material, geometry: THREE.BufferGeometry, x: number, y: number, z: number): this {
    if (geometry.index) geometry = geometry.toNonIndexed(); // parts can only be joined when they are all alike
    geometry.computeBoundingBox();
    geometry.translate(x, y - geometry.boundingBox!.min.y, z);
    this.parts.set(material, [...(this.parts.get(material) ?? []), geometry]);
    return this;
  }
  finish(group = new THREE.Group()): THREE.Group {
    for (const [material, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list), material);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
      for (const g of list) g.dispose();
    }
    return group;
  }
}

// ---- Castles -----------------------------------------------------------------------------
/** How high the flag stands on a castle, and the castle itself. The gate faces the viewer. */
export interface Castle { group: THREE.Group; flagAt: number }

/** How a tower ends: a pointed roof, or a flat top with staggered battlements. */
export type Top = 'pointed' | 'plain';
export type Tops = readonly [Top, Top];
/** A side's home castle, and the two smaller kinds. */
export type CastleKind = 'home' | 'keep' | 'manor';
const kept = new Map<string, Castle>();
/** A castle on 2 x 2 squares, standing around its own middle. Made once for each kind and copied. */
export function makeCastle(side: Side, kind: CastleKind, top: Top): Castle {
  const name = `${side} ${kind} ${top}`;
  if (!kept.has(name)) kept.set(name, side === RED ? squareCastle(kind, top) : roundCastle(kind, top));
  const { group, flagAt } = kept.get(name)!;
  return { group: group.clone(), flagAt };
}

function squareCastle(kind: CastleKind, look: Top): Castle {
  const b = new Builder(), s = stone[RED], top = tooth[RED], red = roof[RED];
  /** Teeth around a square top. */
  const teeth = (x: number, z: number, wide: number, y: number, each: number, size: number): void => {
    for (let n = 0; n < each; n++) for (const e of [-1, 1]) {
      const along = (n / (each - 1) - 0.5) * (wide - size), edge = e * (wide - size) / 2;
      b.put(top, block(size, size * 1.1, size), x + along, y, z + edge);
      if (n > 0 && n < each - 1) b.put(top, block(size, size * 1.1, size), x + edge, y, z + along);
    }
  };
  const hang = (x: number, y: number, z: number, wide = 0.26, tall = 0.56): Builder => b.put(banner, new THREE.PlaneGeometry(wide, tall), x, y, z);
  /** Sloping stone props against the front of a wall. */
  const props = (xs: readonly number[], z: number, tall: number): void => {
    for (const x of xs) b.put(s, block(0.16, tall * 0.55, 0.22), x, 0.14, z).put(s, block(0.16, tall, 0.11), x, 0.14, z - 0.05);
  };
  b.put(s, block(1.94, 0.14, 1.94), 0, 0, 0);
  if (kind === 'manor') { // a long timbered hall with a low square tower at one end
    b.put(s, block(1.7, 0.6, 1.1), 0, 0.14, 0.1).put(plain('#e6d3ab'), block(1.6, 0.34, 1), 0.05, 0.74, 0.1);
    for (const x of [-0.2, 0.1, 0.42, 0.74]) b.put(timber, block(0.07, 0.34, 0.03), x, 0.74, 0.61);
    b.put(timber, block(1.6, 0.07, 0.04), 0.05, 0.74, 0.61);
    b.put(red, facets(new THREE.CylinderGeometry(0.66, 0.66, 1.72, 3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).scale(1, 0.7, 1)), 0.05, 1.08, 0.1);
    b.put(s, block(0.74, 1.6, 0.74), -0.56, 0.14, -0.1);
    teeth(-0.56, -0.1, 0.84, 1.74, 3, 0.18);
    b.put(s, block(0.16, 0.5, 0.16), 0.6, 1.5, -0.2);
    hang(-0.56, 0.86, 0.29);
    b.put(gate[RED], new THREE.PlaneGeometry(0.5, 0.56), 0.24, 0.14, 0.66);
    return { group: b.finish(), flagAt: 1.8 };
  }
  if (kind === 'keep') {
    b.put(s, block(1.5, 0.95, 1.5), 0, 0.14, 0);
    teeth(0, 0, 1.6, 1.09, 4, 0.22);
    b.put(s, block(0.86, 0.5, 0.86), 0, 1.09, 0).put(red, pyramid(0.56, 0.6), 0, 1.59, 0);
    b.put(gate[RED], new THREE.PlaneGeometry(0.56, 0.66), 0, 0.14, 0.76);
    props([-0.66, 0.66], 0.8, 0.8);
    for (const x of [-0.44, 0.44]) hang(x, 0.42, 0.765, 0.2, 0.5);
    return { group: b.finish(), flagAt: 2.1 };
  }
  b.put(s, block(1.5, 0.6, 1.5), 0, 0.14, 0);
  for (const x of [-0.66, 0.66]) for (const z of [-0.66, 0.66]) {
    const tall = z < 0 ? 1.25 : 0.85;
    b.put(s, block(0.5, tall, 0.5), x, 0.14, z).put(top, block(0.62, 0.1, 0.62), x, 0.14 + tall, z);
    if (look === 'pointed') b.put(red, pyramid(0.31, 0.5), x, 0.24 + tall, z);
    else for (const a of [-0.2, 0.2]) for (const c of [-0.2, 0.2]) b.put(top, block(0.18, 0.2, 0.18), x + a, 0.24 + tall, z + c);
    b.put(dark, block(0.1, 0.24, 0.02), x, 0.58, z + 0.25);
  }
  teeth(0, 0.68, 0.8, 0.74, 2, 0.16);
  b.put(s, block(0.8, 1.5, 0.72), 0, 0.14, -0.14).put(top, block(0.9, 0.1, 0.8), 0, 1.64, -0.14);
  b.put(red, facets(new THREE.CylinderGeometry(0.5, 0.5, 0.94, 3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).scale(1, 0.9, 1)), 0, 1.74, -0.14);
  for (const x of [-0.18, 0.18]) b.put(dark, block(0.11, 0.28, 0.02), x, 1.2, 0.225);
  b.put(s, block(0.66, 0.84, 0.2), 0, 0.14, 0.78).put(gate[RED], new THREE.PlaneGeometry(0.52, 0.68), 0, 0.14, 0.89);
  for (const x of [-0.66, 0.66]) hang(x, 0.34, 0.925, 0.24, 0.56);
  for (const side of [-1, 1]) for (const z of [-0.3, 0.1]) b.put(s, block(0.2, 0.5, 0.14), side * 0.82, 0.14, z); // props
  b.put(timber, block(0.86, 0.1, 0.16), 0, 1.08, 0.28); // a wooden balcony under the high windows
  for (const x of [-0.4, 0, 0.4]) b.put(timber, block(0.05, 0.16, 0.05), x, 1.16, 0.34);
  return { group: b.finish(), flagAt: 2.3 };
}

function roundCastle(kind: CastleKind, look: Top): Castle {
  const b = new Builder(), s = stone[0], top = tooth[0], blue = roof[0];
  const teeth = (x: number, z: number, r: number, y: number, count: number, size: number): void => {
    for (let n = 0; n < count; n++) {
      const a = (n + 0.5) / count * Math.PI * 2;
      b.put(top, block(size, size * 1.1, size).rotateY(-a), x + Math.cos(a) * r, y, z + Math.sin(a) * r);
    }
  };
  const pale = tooth[0];
  /** A pointed roof with a gold ball on its tip. */
  const spire = (r: number, h: number, x: number, y: number, z: number): Builder => b.put(blue, cone(r, h), x, y, z).put(gold, new THREE.SphereGeometry(0.075, 8, 6), x, y + h - 0.04, z);
  /** Ivy climbing the front of a round tower, in clumps that get smaller towards the top. */
  const climb = (x: number, z: number, r: number, turn: number, tall: number): void => {
    for (let n = 0; n < 5; n++) {
      const a = turn + (n % 2 ? 0.16 : -0.1), size = 0.3 - n * 0.035;
      b.put(ivy, new THREE.BoxGeometry(size, size, 0.07).rotateY(a), x + Math.sin(a) * r, 0.14 + n * tall / 5, z + Math.cos(a) * r);
    }
  };
  b.put(s, drum(0.97, 0.14, 28), 0, 0, 0);
  if (kind === 'manor') { // two slim towers of different heights, joined by a low round hall
    b.put(s, drum(0.7, 0.62), 0, 0.14, 0.14).put(pale, drum(0.74, 0.08), 0, 0.76, 0.14);
    spire(0.78, 0.6, 0, 0.84, 0.14);
    for (const [x, tall] of [[-0.6, 1.5], [0.6, 1.1]]) {
      b.put(s, drum(0.33, tall), x, 0.14, -0.14).put(pale, drum(0.38, 0.1), x, 0.14 + tall, -0.14).put(dark, block(0.1, 0.24, 0.02), x, tall - 0.2, 0.2);
      spire(0.43, 0.8, x, 0.24 + tall, -0.14);
    }
    climb(0, 0.14, 0.72, 0.75, 0.8);
    b.put(s, block(0.6, 0.66, 0.3), 0, 0.14, 0.72).put(gate[0], new THREE.PlaneGeometry(0.5, 0.6), 0, 0.14, 0.88);
    return { group: b.finish(), flagAt: 1.4 };
  }
  if (kind === 'keep') {
    b.put(s, drum(0.76, 0.9), 0, 0.14, 0).put(s, drum(0.84, 0.14), 0, 1.04, 0);
    teeth(0, 0, 0.75, 1.18, 11, 0.19);
    b.put(s, drum(0.4, 0.5), 0, 1.18, 0);
    b.put(pale, drum(0.48, 0.12), 0, 1.68, 0).put(dark, block(0.12, 0.26, 0.02), 0, 1.32, 0.4);
    teeth(0, 0, 0.4, 1.8, 7, 0.17);
    climb(0, 0, 0.77, -0.8, 0.95);
    b.put(pale, drum(0.79, 0.07), 0, 0.62, 0);
    b.put(s, block(0.66, 0.78, 0.3), 0, 0.14, 0.66).put(gate[0], new THREE.PlaneGeometry(0.5, 0.64), 0, 0.14, 0.82);
    return { group: b.finish(), flagAt: 1.8 };
  }
  b.put(s, drum(0.8, 0.8, 24), 0, 0.14, 0);
  teeth(0, 0, 0.76, 0.94, 16, 0.15);
  for (const [x, z, tall] of [[-0.66, 0.5, 0.95], [0.66, 0.5, 0.95], [-0.6, -0.56, 1.2], [0.6, -0.56, 1.2]]) {
    b.put(s, drum(0.27, tall), x, 0.14, z).put(pale, drum(0.32, 0.14), x, 0.14 + tall, z);
    if (look === 'pointed') spire(0.37, 0.66, x, 0.28 + tall, z);
    else teeth(x, z, 0.24, 0.28 + tall, 6, 0.13);
    b.put(dark, block(0.09, 0.24, 0.02), x, 0.64, z + 0.27);
  }
  b.put(s, drum(0.42, 1.6), 0, 0.14, -0.1).put(pale, drum(0.48, 0.14), 0, 1.74, -0.1);
  spire(0.55, 0.98, 0, 1.86, -0.1);
  b.put(rose, new THREE.CircleGeometry(0.19, 16), 0, 1.24, 0.335);
  climb(-0.66, 0.5, 0.28, -0.35, 0.85);
  climb(0.6, -0.56, 0.28, 0.5, 1.1);
  b.put(s, block(0.66, 0.86, 0.3), 0, 0.14, 0.72).put(gate[0], new THREE.PlaneGeometry(0.52, 0.68), 0, 0.14, 0.88);
  return { group: b.finish(), flagAt: 2.72 };
}

// ---- Walls -------------------------------------------------------------------------------
export const WALL_HEIGHT = 1.15;
const TOWER_HEIGHT = [1.32, 1.5] as const; // ends and junctions stand a little taller
const CORNER_HEIGHT = 1.5; // and the corners are real towers, but not so tall that they hide a hole two squares behind
const MOST_TEETH = 8;
/** Red's are square to the edge. Blue's towers are round, a touch wider than a square so they meet their neighbours. */
const towerShape = [
  spread(new THREE.CylinderGeometry(0.56, 0.54, TOWER_HEIGHT[0], 20), 3.4, TOWER_HEIGHT[0]),
  block(1.12, TOWER_HEIGHT[RED], 1.12),
].map((g, side) => g.translate(0, TOWER_HEIGHT[side] / 2, 0));
const wallShape = block(1, WALL_HEIGHT, 1).translate(0, WALL_HEIGHT / 2, 0);
/** A corner tower: windows, a jutting rim, and either a pointed roof or staggered battlements over a row of roof tiles. */
function cornerTower(side: Side, top: Top): THREE.Mesh[] {
  const b = new Builder(), h = CORNER_HEIGHT, s = stone[side], pale = tooth[side], tiles = roof[side], square = side === RED;
  if (square) b.put(s, block(1.12, h, 1.12), 0, 0, 0).put(pale, block(1.3, 0.2, 1.3), 0, h, 0);
  else b.put(s, drum(0.6, h, 20, 0.56), 0, 0, 0).put(pale, drum(0.58, 0.2, 20, 0.66), 0, h, 0);
  const front = square ? 0.57 : 0.6;
  b.put(pale, block(0.3, 0.5, 0.04), 0, 0.7, front - 0.01).put(dark, block(0.16, 0.38, 0.04), 0, 0.76, front + 0.01);
  if (top === 'pointed') {
    if (square) b.put(tiles, pyramid(0.7, 0.68), 0, h + 0.2, 0);
    else b.put(tiles, cone(0.72, 0.85, 20), 0, h + 0.2, 0).put(gold, new THREE.SphereGeometry(0.1, 8, 6), 0, h + 0.97, 0);
  } else if (square) {
    b.put(tiles, facets(new THREE.CylinderGeometry(0.6 * Math.SQRT2, 0.74 * Math.SQRT2, 0.24, 4).rotateY(Math.PI / 4)), 0, h + 0.2, 0);
    b.put(s, block(1.16, 0.2, 1.16), 0, h + 0.44, 0).put(dark, block(0.72, 0.02, 0.72), 0, h + 0.64, 0);
    for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || z) b.put(pale, block(0.25, x && z ? 0.38 : 0.26, 0.25), x * 0.455, h + 0.64, z * 0.455);
  } else {
    b.put(tiles, drum(0.76, 0.24, 20, 0.6), 0, h + 0.2, 0);
    b.put(s, drum(0.6, 0.2, 20), 0, h + 0.44, 0).put(dark, drum(0.38, 0.02, 20), 0, h + 0.64, 0);
    for (let n = 0; n < 8; n++) {
      const a = (n + 0.5) * Math.PI / 4;
      b.put(pale, block(0.2, n % 2 ? 0.38 : 0.26, 0.24).rotateY(-a), Math.cos(a) * 0.5, h + 0.64, Math.sin(a) * 0.5);
    }
  }
  return b.finish().children as THREE.Mesh[];
}
const linkShape = block(0.5, WALL_HEIGHT, 0.7).translate(0, WALL_HEIGHT / 2, 0); // between round towers that touch at a corner
const toothShape = [new THREE.CylinderGeometry(0.13, 0.13, 0.26, 8), new THREE.BoxGeometry(0.27, 0.3, 0.27)];
const clear = (m: THREE.MeshStandardMaterial) => Object.assign(m.clone(), { transparent: true, opacity: 0.3, depthWrite: false });
const facesOf = (side: Side, tower: boolean, see: (m: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial): THREE.Material[] => {
  const s = see(stone[side]), w = see(walk[side]);
  return tower && side !== RED ? [s, w, w] : [s, s, w, w, s, s]; // a cylinder has 3 parts, a box 6
};

export interface WallSquare { x: number; z: number; side: Side; /** Which neighbours are wall. */ n: boolean; s: boolean; e: boolean; w: boolean; /** A wall that touches only at this corner, and closes the gap. */ se: boolean; sw: boolean; /** Where the wall turns, and a tower stands. */ corner: boolean; seeThrough: boolean }

/** Draws every wall in a few goes, however many there are. */
export class Walls {
  readonly group = new THREE.Group();
  private runs: THREE.InstancedMesh[];
  private towers: THREE.InstancedMesh[];
  private teeth: THREE.InstancedMesh[];
  /** The parts of the corner towers, for each side. */
  private corners: THREE.InstancedMesh[][];
  private links: THREE.InstancedMesh;
  private faint = new THREE.Group();
  private faintPaint = ([0, 1] as const).map(side => [facesOf(side, false, clear), facesOf(side, true, clear)]);

  constructor(most: number, tops: Tops) {
    const many = (geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], count: number): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.group.add(mesh);
      return mesh;
    };
    const same = (m: THREE.MeshStandardMaterial) => m;
    this.runs = ([0, 1] as const).map(side => many(wallShape, facesOf(side, false, same), most));
    this.towers = ([0, 1] as const).map(side => many(towerShape[side], facesOf(side, true, same), most));
    this.teeth = ([0, 1] as const).map(side => many(toothShape[side], tooth[side], most * MOST_TEETH));
    this.corners = ([0, 1] as const).map(side => cornerTower(side, tops[side]).map(part => many(part.geometry, part.material, most)));
    this.links = many(linkShape, facesOf(0, false, same), most * 2);
    this.group.add(this.faint);
  }

  draw(squares: readonly WallSquare[]): void {
    const all = this.meshes(), spot = new THREE.Matrix4();
    for (const mesh of all) mesh.count = 0;
    const add = (mesh: THREE.InstancedMesh, x: number, y: number, z: number): void => { mesh.setMatrixAt(mesh.count++, spot.makeTranslation(x, y, z)); };
    this.faint.clear();
    for (const q of squares) {
      const straight = (q.n && q.s && !q.e && !q.w) || (q.e && q.w && !q.n && !q.s);
      for (const [on, way] of [[q.se, 1], [q.sw, -1]] as const) if (on && q.side !== RED) {
        this.links.setMatrixAt(this.links.count++, spot.makeRotationY(way * Math.PI / 4).setPosition(q.x + way * 0.5, 0, q.z + 0.5));
      }
      if (q.seeThrough) {
        const mesh = new THREE.Mesh(straight ? wallShape : towerShape[q.side], this.faintPaint[q.side][straight ? 0 : 1]);
        mesh.position.set(q.x, 0, q.z);
        this.faint.add(mesh);
        continue;
      }
      if (q.corner) { for (const part of this.corners[q.side]) add(part, q.x, 0, q.z); continue; }
      add((straight ? this.runs : this.towers)[q.side], q.x, 0, q.z);
      const teeth = this.teeth[q.side];
      if (straight) {
        for (const [dx, dz, open] of [[0, -1, !q.n], [0, 1, !q.s], [1, 0, !q.e], [-1, 0, !q.w]] as const) if (open) for (const along of [-0.25, 0.25]) {
          add(teeth, q.x + (dx ? dx * 0.38 : along), WALL_HEIGHT + 0.11, q.z + (dz ? dz * 0.38 : along));
        }
      } else if (q.side === RED) for (const dx of [-0.42, 0.42]) for (const dz of [-0.42, 0.42]) add(teeth, q.x + dx, TOWER_HEIGHT[RED] + 0.12, q.z + dz);
      else for (let n = 0; n < 6; n++) add(teeth, q.x + Math.cos(n * Math.PI / 3) * 0.42, TOWER_HEIGHT[0] + 0.1, q.z + Math.sin(n * Math.PI / 3) * 0.42);
    }
    for (const mesh of all) mesh.instanceMatrix.needsUpdate = true;
  }

  private meshes(): THREE.InstancedMesh[] { return [...this.runs, ...this.towers, ...this.teeth, ...this.corners.flat(), this.links]; }

  /** The shapes and paints are shared, so only the lists of places go. */
  dispose(): void {
    for (const mesh of this.meshes()) mesh.dispose();
    for (const part of this.corners.flat()) part.geometry.dispose(); // these are made for each match
  }
}

// ---- Cannons -----------------------------------------------------------------------------
export const RAISED = -0.28; // a loaded barrel points up
const bronze = plain('#a88452', { roughness: 0.38, metalness: 0.45 }), oldBronze = plain('#7d6138', { roughness: 0.45, metalness: 0.4 });
const iron = plain('#343945', { roughness: 0.45, metalness: 0.35 }), darkIron = plain('#1f222b', { roughness: 0.5 });
const redWood = plain('#6e3f2c'), greyWood = plain('#6b6257');
const band = ['#5f78f0', '#e8503f'].map(c => plain(c));
/** A tube lying along z, thickest at the back. */
const tube = (front: number, back: number, length: number, sides = 14) => new THREE.CylinderGeometry(front, back, length, sides).rotateX(Math.PI / 2);
const wheel = (r: number, wide: number, sides: number) => new THREE.CylinderGeometry(r, r, wide, sides).rotateZ(Math.PI / 2);

/** A cannon on 2 x 2 squares, pointing at the other side. The barrel is a group of its own, so it can tip. */
export function makeCannon(side: Side): THREE.Group {
  const base = new Builder(), gun = new Builder(), barrel = new THREE.Group();
  if (side === RED) { // short and fat, on a stepped wooden carriage with four small wheels
    for (const s of [-1, 1]) {
      base.put(redWood, new THREE.BoxGeometry(0.2, 0.36, 1.5), s * 0.42, 0.24, -0.1).put(redWood, new THREE.BoxGeometry(0.2, 0.22, 0.8), s * 0.42, 0.58, 0.1);
      for (const z of [-0.6, 0.42]) base.put(oldBronze, wheel(0.22, 0.16, 8), s * 0.6, 0, z);
    }
    base.put(redWood, new THREE.BoxGeometry(0.7, 0.16, 1.4), 0, 0.26, -0.1);
    gun.put(bronze, tube(0.31, 0.42, 1.2, 8), 0, -0.42, 0.16).put(oldBronze, tube(0.43, 0.38, 0.24, 8), 0, -0.43, 0.8);
    gun.put(band[side], tube(0.44, 0.44, 0.2, 8), 0, -0.44, -0.12).put(dark, tube(0.24, 0.24, 0.02, 8), 0, -0.24, 0.925);
  } else { // long and slim, between two big wheels, with a trail behind
    for (const s of [-1, 1]) {
      base.put(darkIron, wheel(0.52, 0.12, 20), s * 0.52, 0, 0).put(greyWood, wheel(0.38, 0.14, 20), s * 0.52, 0.14, 0).put(darkIron, wheel(0.12, 0.2, 10), s * 0.52, 0.4, 0);
      base.put(greyWood, new THREE.BoxGeometry(0.14, 0.18, 1.3), s * 0.2, 0.3, -0.38);
    }
    base.put(greyWood, new THREE.BoxGeometry(0.9, 0.16, 0.22), 0, 0.44, 0);
    gun.put(iron, tube(0.19, 0.29, 1.65), 0, -0.29, 0.22).put(darkIron, tube(0.27, 0.23, 0.16), 0, -0.27, 1.04);
    gun.put(band[side], tube(0.31, 0.31, 0.2), 0, -0.31, -0.12).put(darkIron, new THREE.SphereGeometry(0.14, 10, 8), 0, -0.14, -0.7);
  }
  gun.finish(barrel);
  barrel.position.y = 0.78;
  barrel.rotation.x = RAISED;
  barrel.name = 'barrel';
  const cannon = base.finish();
  cannon.add(barrel);
  cannon.rotation.y = side === 0 ? Math.PI / 2 : -Math.PI / 2;
  return cannon;
}
