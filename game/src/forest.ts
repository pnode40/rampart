// Small forests scattered over the land, different every match. Looks only: anything built on a tree,
// or a ball landing on it, clears it away, and the rules never see it.
import * as THREE from 'three';
import { Cell, H, W, at, inBoard, sideOf, type Board, type Side } from './game/board';
import { makeRng } from './game/rng';
import type { Models } from './models';

const PATH = 11; // squares from a castle to the end of its path, at most
const GROUPS = 11; // on each side
const FEWEST = 3, MOST = 8; // trees in a group
const APART = 6; // squares between the middles of two groups
/** Makes a large tree about twice as tall as a wall, which is as tall as a castle and lower than a corner tower. */
export const GROWN = 1.15;
const CLEAR = 4; // squares kept free around castles and starting walls, so trees leave the castle hills open

/** dx and dy nudge it off the middle of its square, so forests do not stand in rows. */
export interface Tree { x: number; y: number; big: boolean; size: number; turn: number; dx: number; dy: number }

/** Picks a square for every tree. The same seed gives the same forests. */
export function plantTrees(board: Board, seed: number): Tree[] {
  const rnd = makeRng(seed ^ 0x7ee5), trees: Tree[] = [], taken = new Set<number>();
  const free = (x: number, y: number, side: Side): boolean => {
    if (!inBoard(x, y) || sideOf(x, y) !== side || taken.has(at(x, y))) return false;
    for (let b = -CLEAR; b <= CLEAR; b++) for (let a = -CLEAR; a <= CLEAR; a++) {
      if (!inBoard(x + a, y + b)) continue;
      const cell = board.cells[at(x + a, y + b)];
      if (cell === Cell.WALL || cell === Cell.CASTLE) return false;
      if (cell === Cell.WATER && Math.abs(a) < 2 && Math.abs(b) < 2) return false;
    }
    return !board.castles.some(c => Math.abs(x - c.x - 0.5) < 3 && y > c.y && y < c.y + PATH); // off the path to its gate
  };
  for (const side of [0, 1] as const) {
    const middles: [number, number][] = [];
    for (let tries = 0; middles.length < GROUPS && tries < 600; tries++) {
      const cx = Math.floor(rnd() * W), cy = Math.floor(rnd() * H);
      if (!free(cx, cy, side) || middles.some(([x, y]) => Math.hypot(x - cx, y - cy) < APART)) continue;
      middles.push([cx, cy]);
      // Grow outwards from the middle, so a group is a ragged clump and not a square.
      const clump: [number, number][] = [[cx, cy]], want = FEWEST + Math.floor(rnd() * (MOST - FEWEST + 1));
      taken.add(at(cx, cy));
      for (let n = 0; clump.length < want && n < 60; n++) {
        const [x, y] = clump[Math.floor(rnd() * clump.length)], way = Math.floor(rnd() * 4);
        const nx = x + [1, -1, 0, 0][way], ny = y + [0, 0, 1, -1][way];
        if (!free(nx, ny, side)) continue;
        taken.add(at(nx, ny));
        clump.push([nx, ny]);
      }
      for (const [x, y] of clump) trees.push({ x, y, big: rnd() < 0.55, size: 0.85 + rnd() * 0.3, turn: rnd() * Math.PI * 2, dx: (rnd() - 0.5) * 0.5, dy: (rnd() - 0.5) * 0.5 });
    }
  }
  return trees;
}

const GONE = new THREE.Matrix4().makeScale(0, 0, 0);

/** Draws the trees, each kind in one go, and takes away the ones that were built on or hit. */
export class Forest {
  readonly group = new THREE.Group();
  private trees: { tree: Tree; meshes: THREE.InstancedMesh[]; index: number }[] = [];
  private meshes: THREE.InstancedMesh[] = [];

  constructor(models: Models, board: Board, seed: number) {
    const all = plantTrees(board, seed);
    for (const big of [true, false]) {
      const mine = all.filter(t => t.big === big), model = models.make(big ? 'treeLarge' : 'treeSmall', 'nature');
      model.updateMatrixWorld(true);
      const meshes: THREE.InstancedMesh[] = [], stand = new THREE.Object3D();
      model.traverse(part => {
        if (!(part instanceof THREE.Mesh)) return;
        const mesh = new THREE.InstancedMesh(part.geometry, part.material, mine.length);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        mine.forEach((t, i) => {
          stand.position.set(t.x + t.dx - W / 2 + 0.5, 0, t.y + t.dy - H / 2 + 0.5);
          stand.rotation.y = t.turn;
          stand.scale.setScalar(t.size * GROWN);
          stand.updateMatrix();
          mesh.setMatrixAt(i, stand.matrix.clone().multiply(part.matrixWorld));
        });
        meshes.push(mesh);
        this.group.add(mesh);
      });
      this.meshes.push(...meshes);
      mine.forEach((tree, index) => this.trees.push({ tree, meshes, index }));
    }
  }

  /** A tree that goes stays gone for the match. */
  clearFor(board: Board): void {
    this.trees = this.trees.filter(({ tree, meshes, index }) => {
      const i = at(tree.x, tree.y);
      if (board.cells[i] === Cell.LAND && !board.hits[i] && !board.burning[i]) return true;
      for (const mesh of meshes) { mesh.setMatrixAt(index, GONE); mesh.instanceMatrix.needsUpdate = true; }
      return false;
    });
  }

  /** The shapes and colours belong to the models, which are used again. */
  dispose(): void { for (const mesh of this.meshes) mesh.dispose(); }
}
