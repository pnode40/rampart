// The Castle Kit pieces, packed into the page so the single file needs no internet.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import wall from '../../assets/castle-kit/wall.glb?inline';
import corner from '../../assets/castle-kit/wall-corner.glb?inline';
import post from '../../assets/castle-kit/tower-square.glb?inline';
import base from '../../assets/castle-kit/tower-square-base.glb?inline';
import mid from '../../assets/castle-kit/tower-square-mid-windows.glb?inline';
import roof from '../../assets/castle-kit/tower-square-top-roof-high.glb?inline';
import flag from '../../assets/castle-kit/flag.glb?inline';
import treeLarge from '../../assets/castle-kit/tree-large.glb?inline';
import treeSmall from '../../assets/castle-kit/tree-small.glb?inline';
import rocksLarge from '../../assets/castle-kit/rocks-large.glb?inline';
import rocksSmall from '../../assets/castle-kit/rocks-small.glb?inline';
import colormap from '../../assets/castle-kit/Textures/colormap.png?inline';
import greyBlue from '../../assets/castle-kit/Textures/grey-blue.png?inline';
import greyRed from '../../assets/castle-kit/Textures/grey-red.png?inline';

const FILES = { wall, corner, post, base, mid, roof, flag, treeLarge, treeSmall, rocksLarge, rocksSmall };
export type Piece = keyof typeof FILES;
export type Paint = 0 | 1 | 'nature';

export interface Models { make(piece: Piece, paint: Paint, seeThrough?: boolean): THREE.Object3D }

export async function loadModels(): Promise<Models> {
  const manager = new THREE.LoadingManager();
  // Every model asks for this colour image by name; hand it the packed copy.
  manager.setURLModifier(url => (url.endsWith('Textures/colormap.png') ? colormap : url));
  const loader = new GLTFLoader(manager);
  const pieces = {} as Record<Piece, THREE.Object3D>;
  await Promise.all((Object.keys(FILES) as Piece[]).map(async name => {
    const bytes = Uint8Array.from(atob(FILES[name].split(',')[1]), c => c.charCodeAt(0));
    pieces[name] = (await loader.parseAsync(bytes.buffer, '')).scene;
  }));
  const paint = async (url: string): Promise<THREE.Material> => {
    const map = await new THREE.TextureLoader().loadAsync(url);
    map.flipY = false; // glTF images are stored top down
    map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map, roughness: 1, side: THREE.DoubleSide });
  };
  const paints: Record<Paint, THREE.Material> = { 0: await paint(greyBlue), 1: await paint(greyRed), nature: await paint(colormap) };
  const clear = (m: THREE.Material): THREE.Material => Object.assign(m.clone(), { transparent: true, opacity: 0.3, depthWrite: false });
  const clearPaints: Record<Paint, THREE.Material> = { 0: clear(paints[0]), 1: clear(paints[1]), nature: clear(paints.nature) };
  return {
    make(piece, which, seeThrough = false) {
      const copy = pieces[piece].clone();
      copy.traverse(o => {
        if (o instanceof THREE.Mesh) { o.material = (seeThrough ? clearPaints : paints)[which]; o.castShadow = !seeThrough; o.receiveShadow = true; }
      });
      return copy;
    },
  };
}
