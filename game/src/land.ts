// The ground: hilly grass, a raised hill under each castle, the river and its banks, painted once for each match by the graphics card
// onto one picture. Looks only: the hills are shading, and the rules use the squares underneath.
import * as THREE from 'three';
import { H, W, newBoard, riverAt } from './game/board';

/** Squares of land painted around the board, enough for a window of any usual shape. */
const SIDES = 16, ENDS = 10;
const PIXELS = 32; // to a square
const HILLS = 6; // one for each castle
// How far a castle's hill reaches from its middle, and how tall its cliff looks, in squares.
const HOME_HILL = [5.5, 1.5] as const, OTHER_HILL = [2.9, 1.1] as const;

const PAINT = /* glsl */ `
precision highp float;
uniform sampler2D wet; // how much water is around each square, 0 to 1
uniform vec2 board; uniform vec2 rim;
uniform vec4 hills[HILLS]; // middle x and y, reach, cliff height
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float cell(ivec2 c) { return texelFetch(wet, clamp(c, ivec2(0), textureSize(wet, 0) - 1), 0).r; }
float water(vec2 p) { // smooth between the middles of the squares
  vec2 q = p + rim - 0.5, f = fract(q); ivec2 i = ivec2(floor(q));
  return mix(mix(cell(i), cell(i + ivec2(1, 0)), f.x), mix(cell(i + ivec2(0, 1)), cell(i + ivec2(1, 1)), f.x), f.y);
}
float hill(vec2 p) { return noise(vec2(p.x * 0.16 + 3.0, p.y * 0.24 + p.x * 0.05)) * 0.7 + noise(vec2(p.x * 0.36 + 9.0, p.y * 0.5)) * 0.3; }
// A ledge in the open land: 1 on the high side. It stays away from the castles and the river.
float shelf(vec2 p) { return noise(p * vec2(0.085, 0.11) + vec2(41.0, 7.0)) * 0.75 + noise(p * 0.31 + 60.0) * 0.25; }
float rag(vec2 p) { return (noise(p * 0.9 + 13.0) - 0.5) * 0.9 + (noise(p * 2.7 + 31.0) - 0.5) * 0.3; }
/** How far outside a castle's hill a spot is. Below 0 is on top. */
float away(vec2 p, vec4 h) {
  vec2 q = abs(p - h.xy) - h.z + 1.8;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 1.8 + rag(p);
}
vec3 rock(vec2 p, float down) { // down: 0 at the top of the cliff, 1 at its foot
  float crack = noise(vec2(p.x * 3.4, p.y * 0.9)) - 0.5, layer = noise(vec2(p.x * 0.7, p.y * 5.0)) - 0.5;
  return vec3(134, 126, 112) / 255.0 * (1.08 - down * 0.42 + crack * 0.5 + layer * 0.22);
}
vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
void main() {
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * (board + 2.0 * rim) - rim; // in squares, from the top left of the board
  bool inside = p.x >= 0.0 && p.y >= 0.0 && p.x < board.x && p.y < board.y;
  float w = water(p) + (noise(p * 2.2) - 0.5) * 0.07;
  float slope = (hill(p - vec2(0.35, 0.5)) - hill(p + vec2(0.35, 0.5))) * 3.2;
  float blade = noise((p + rim) * vec2(18.0, 6.4)) - 0.5, patch_ = noise(p * 1.1 + vec2(20.0, 0.0)) - 0.5;
  vec3 c = vec3(98, 140, 66) / 255.0 * (1.0 + slope * 0.34 + blade * 0.13 + patch_ * 0.07);
  float dry = 1.0 - smoothstep(0.02, 0.2, w);
  // Low ledges, where the land steps down towards the viewer.
  float near = 99.0;
  for (int i = 0; i < HILLS; i++) near = min(near, away(p, hills[i]));
  float open = dry * smoothstep(2.0, 3.5, near) * (inside ? 1.0 : 0.6);
  const float LEVEL = 0.54, DROP = 1.0;
  float here = shelf(p), above = shelf(p - vec2(0.0, DROP));
  c *= 1.0 + open * 0.16 * smoothstep(LEVEL, LEVEL + 0.01, here) * (1.0 - smoothstep(LEVEL + 0.02, LEVEL + 0.16, here)); // a lit brow, fading back into the hill
  c *= 1.0 - open * 0.2 * smoothstep(LEVEL - 0.13, LEVEL - 0.01, here) * step(here, LEVEL); // shade below it
  if (here < LEVEL && above > LEVEL) {
    float down = clamp((above - LEVEL) / max(above - here, 0.001), 0.0, 1.0);
    c = mix(c, mix(rock(p, 1.0 - down), c, 0.15), open * smoothstep(0.0, 0.02, above - LEVEL));
  }
  // The castles' hills: a bright top, a rocky cliff on the near side, shade to the right, and a path up.
  for (int i = 0; i < HILLS; i++) {
    vec4 h = hills[i];
    float d = away(p, h), up = away(p - vec2(0.0, h.w), h), side = p.x - h.x;
    float bend = sin((p.y - h.y) * 0.75 + float(i)) * 0.35 * smoothstep(h.z - 1.0, h.z + 2.0, p.y - h.y);
    float foot = h.z + h.w + 2.6;
    float path = (1.0 - smoothstep(0.55, 0.8, abs(side - bend) + rag(p * 1.6) * 0.18)) * step(0.0, p.y - h.y) * (1.0 - smoothstep(foot - 1.4, foot, p.y - h.y));
    c *= 1.0 - 0.34 * (1.0 - smoothstep(0.0, 1.5, away(p - vec2(0.9, -0.2), h))) * step(0.0, d); // shade
    c *= 1.0 - 0.22 * (1.0 - smoothstep(0.0, 0.9, up)) * step(0.0, d); // the foot of the cliff
    c = mix(c, c * 1.16 + 0.015, 1.0 - smoothstep(-0.1, 0.05, d));
    if (d > 0.0 && up < 0.0) c = rock(p, clamp(d / (d - up + 0.001), 0.0, 1.0));
    c = mix(c, vec3(172, 196, 112) / 255.0, 0.55 * smoothstep(-0.32, -0.1, d) * (1.0 - smoothstep(-0.02, 0.04, d))); // lit edge
    vec3 dirt = vec3(168, 146, 106) / 255.0 * (1.0 + blade * 0.2 + patch_ * 0.25 - 0.14 * step(0.0, d) * step(up, 0.0));
    c = mix(c, dirt, path * dry * 0.92);
  }
  // A faint line around each square, to line up the wall pieces.
  vec2 edge = fract(p);
  if (inside && w < 0.4 && (edge.x < 0.05 || edge.y < 0.06)) c *= 0.8;
  if (!inside) c *= vec3(0.66, 0.7, 0.72);
  vec3 bank = vec3(150, 112, 66) / 255.0 * (1.0 + blade * 0.25 + patch_ * 0.3) * (inside ? 1.0 : 0.75);
  c = mix(c, bank, smoothstep(0.3, 0.38, w));
  vec3 river = mix(vec3(74, 146, 178), vec3(40, 104, 140), smoothstep(0.5, 1.0, w)) / 255.0;
  river += smoothstep(0.62, 0.8, noise(vec2(p.x * 0.9 + p.y * 0.25, p.y * 2.6))) * 0.05;
  river = mix(river, vec3(190, 222, 230) / 255.0, (1.0 - smoothstep(0.5, 0.6, w)) * 0.55); // foam
  c = mix(c, river, smoothstep(0.46, 0.49, w));
  gl_FragColor = vec4(linear(clamp(c, 0.0, 1.0)), 1.0);
}`;

/** The river's squares, blurred so that its banks curve instead of going in steps. */
function wetness(): THREE.DataTexture {
  const wide = W + 2 * SIDES, tall = H + 2 * ENDS, data = new Float32Array(wide * tall);
  const isWet = (x: number, y: number): number => {
    const [first, last] = riverAt(Math.min(H - 1, Math.max(0, y))); // off the board it runs straight on
    return +(x >= first && x <= last);
  };
  for (let y = 0; y < tall; y++) for (let x = 0; x < wide; x++) {
    let sum = 0, all = 0;
    for (let b = -2; b <= 2; b++) for (let a = -1; a <= 1; a++) {
      const weight = Math.exp(-(a * a * 1.6 + b * b * 0.45));
      sum += weight * isWet(x - SIDES + a, y - ENDS + b);
      all += weight;
    }
    data[y * wide + x] = sum / all;
  }
  const texture = new THREE.DataTexture(data, wide, tall, THREE.RedFormat, THREE.FloatType);
  texture.needsUpdate = true;
  return texture;
}

export interface Land { mesh: THREE.Mesh; dispose(): void }

/** Paints the land for the board now in use. */
export function makeLand(renderer: THREE.WebGLRenderer): Land {
  const wide = W + 2 * SIDES, tall = H + 2 * ENDS, wet = wetness();
  const target = new THREE.WebGLRenderTarget(wide * PIXELS, tall * PIXELS, {
    type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  });
  const brush = new THREE.ShaderMaterial({
    uniforms: { wet: { value: wet }, board: { value: new THREE.Vector2(W, H) }, rim: { value: new THREE.Vector2(SIDES, ENDS) },
      hills: { value: newBoard().castles.map(c => new THREE.Vector4(c.x + 1, c.y + 1, ...(c.home ? HOME_HILL : OTHER_HILL))) } },
    defines: { HILLS },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: PAINT, depthTest: false, depthWrite: false,
  });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), brush), easel = new THREE.Scene();
  sheet.frustumCulled = false;
  easel.add(sheet);
  renderer.setRenderTarget(target);
  renderer.render(easel, new THREE.Camera());
  renderer.setRenderTarget(null);
  sheet.geometry.dispose(); brush.dispose(); wet.dispose();

  const material = new THREE.MeshStandardMaterial({ map: target.texture, roughness: 1 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall).rotateX(-Math.PI / 2), material);
  mesh.receiveShadow = true;
  return { mesh, dispose() { mesh.geometry.dispose(); material.dispose(); target.dispose(); } };
}
