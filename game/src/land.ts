// The ground: hilly grass, a round grassy hill under each castle, the river's banks, painted once for each match by the graphics card
// onto one picture. The water moves, so it is drawn on top of that for every picture. Looks only: the hills are shading, and the rules use the squares underneath.
import * as THREE from 'three';
import { H, W, newBoard, riverAt, type Shapes, type Side } from './game/board';
import { wallsOf } from './game/shapes';

/** Squares of land painted around the board, enough for a window of any usual shape. */
const SIDES = 16, ENDS = 10;
const PIXELS = 32; // to a square
const HILLS = 6; // one for each castle
// How far the flat top of a castle's hill reaches from its middle, and how wide its slope is, in squares.
const HOME_HILL = [4.9, 2.7] as const, OTHER_HILL = [2.0, 2.5] as const;

const NOISE = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
`;
const LINEAR = /* glsl */ `vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
`;

const PAINT = /* glsl */ `
precision highp float;
uniform sampler2D wet; // how much water is around each square, 0 to 1
uniform vec2 board; uniform vec2 rim;
uniform vec4 hills[HILLS]; // middle of the castle, reach of the flat top, width of the slope
uniform vec4 rings[HILLS]; // how far the walls around it are off its middle, and how much further they reach than usual
varying vec2 vUv;
${NOISE}float cell(ivec2 c) { return texelFetch(wet, clamp(c, ivec2(0), textureSize(wet, 0) - 1), 0).r; }
float water(vec2 p) { // smooth between the middles of the squares
  vec2 q = p + rim - 0.5, f = fract(q); ivec2 i = ivec2(floor(q));
  return mix(mix(cell(i), cell(i + ivec2(1, 0)), f.x), mix(cell(i + ivec2(0, 1)), cell(i + ivec2(1, 1)), f.x), f.y);
}
float hill(vec2 p) { // bent out of line first, so the hills do not fall into rows
  p += (vec2(noise(p * 0.13 + 5.0), noise(p * 0.13 + 31.0)) - 0.5) * 7.0;
  return noise(p * 0.17 + 3.0) * 0.7 + noise(mat2(0.8, 0.6, -0.6, 0.8) * p * 0.37 + 9.0) * 0.3;
}
// Rolling hills in the open land.
float shelf(vec2 p) { return noise(p * vec2(0.085, 0.11) + vec2(41.0, 7.0)) * 0.75 + noise(p * 0.31 + 60.0) * 0.25; }
/** How high a spot is on a castle's hill: 1 on the flat top, 0 where the slope ends. No hard edge, so a wall can cross it. */
float mound(vec2 p, vec4 h, vec4 r) {
  vec2 q = abs(p - h.xy - r.xy) - r.zw - h.z + 2.2;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 2.2 + (noise(p * 0.45 + 13.0) - 0.5) * 0.9;
  return 1.0 - smoothstep(0.0, h.w, d);
}
${LINEAR}void main() {
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * (board + 2.0 * rim) - rim; // in squares, from the top left of the board
  bool inside = p.x >= 0.0 && p.y >= 0.0 && p.x < board.x && p.y < board.y;
  float w = water(p) + (noise(p * 2.2) - 0.5) * 0.07;
  float slope = (hill(p - vec2(0.35, 0.5)) - hill(p + vec2(0.35, 0.5))) * 2.6;
  float blade = noise((p + rim) * vec2(18.0, 6.4)) - 0.5, patch_ = noise(p * 1.1 + vec2(20.0, 0.0)) - 0.5;
  vec3 c = vec3(98, 140, 66) / 255.0 * (1.0 + slope * 0.14 + (hill(p) - 0.5) * 0.42 + blade * 0.13 + patch_ * 0.07);
  float dry = 1.0 - smoothstep(0.02, 0.2, w);
  vec2 lean = vec2(0.4, 0.45); // the light comes from the top left
  c *= 1.0 + clamp((shelf(p + lean) - shelf(p - lean)) * 1.2 + (shelf(p) - 0.5) * 0.22, -0.16, 0.16) * dry;
  // The castles' hills: light on the near slopes to the light, shade on the far ones.
  for (int i = 0; i < HILLS; i++) {
    vec4 h = hills[i], r = rings[i];
    float up = mound(p, h, r), tilt = clamp(mound(p + lean, h, r) - mound(p - lean, h, r), -0.3, 0.3);
    float shade = smoothstep(0.0, 0.7, mound(p - vec2(1.3, 1.0), h, r)) * (1.0 - smoothstep(0.0, 0.5, up)); // on the grass beside it
    vec3 lawn = vec3(98, 140, 66) / 255.0 * (1.0 + blade * 0.13 + patch_ * 0.07); // the same grass without the rolling hills
    c = mix(c * (1.0 - 0.3 * shade), lawn * mix(0.86, 1.24, smoothstep(0.35, 0.95, up)) * (1.0 + tilt * (tilt > 0.0 ? 0.7 : 1.2)), smoothstep(0.0, 0.3, up) * dry);
  }
  // A faint line around each square, to line up the wall pieces.
  vec2 edge = fract(p);
  if (inside && w < 0.4 && (edge.x < 0.05 || edge.y < 0.06)) c *= 0.8;
  if (!inside) c *= vec3(0.66, 0.7, 0.72);
  vec3 bank = vec3(150, 112, 66) / 255.0 * (1.0 + blade * 0.25 + patch_ * 0.3) * (inside ? 1.0 : 0.75);
  c = mix(c, bank, smoothstep(0.3, 0.38, w));
  gl_FragColor = vec4(linear(clamp(c, 0.0, 1.0)), w); // how wet it is goes along, for the river that is drawn on top
}`;

/**
 * The river, drawn anew for every picture because it moves. It flows down the screen and follows the bends.
 * It stays dark and calm in the middle, so balls, shadows and marks over it are easy to see.
 */
const RIVER_HEAD = /* glsl */ `
uniform float flow; // seconds the river has run
uniform sampler2D middle; // the middle of the river in each row
uniform vec2 board; uniform vec2 rim;
${NOISE}${LINEAR}
float middleAt(float y) {
  float q = y + rim.y - 0.5, f = fract(q); int i = int(floor(q)), last = textureSize(middle, 0).y - 1;
  return mix(texelFetch(middle, ivec2(0, clamp(i, 0, last)), 0).r, texelFetch(middle, ivec2(0, clamp(i + 1, 0, last)), 0).r, f);
}
vec3 riverColor(vec2 p, float w) {
  vec2 q = vec2(p.x - middleAt(p.y), p.y); // straightened out
  float bend = (noise(q * 0.5 + vec2(0.0, -flow * 0.35)) - 0.5) * 0.8;
  float deep = smoothstep(0.5, 1.0, w);
  vec3 c = mix(vec3(74, 146, 178), vec3(33, 92, 130), deep) / 255.0;
  c *= 1.0 + (noise(q * vec2(0.55, 0.4) + vec2(9.0, -flow * 0.3)) - 0.5) * 0.22; // slow light and dark patches
  // Two layers of ripples at different speeds. Where they meet, the light catches.
  float near = noise(vec2(q.x * 0.9 + bend, q.y * 2.4 - flow * 1.5)), far = noise(vec2(q.x * 1.3 - bend + 40.0, q.y * 3.1 - flow * 0.9));
  c += smoothstep(0.6, 0.85, near) * 0.045;
  c += smoothstep(0.66, 0.9, near * far * 1.55) * 0.13;
  float lap = 0.55 + (noise(p * 1.3 + vec2(0.0, -flow * 0.5)) - 0.5) * 0.09 + sin(flow * 1.1 + p.y * 0.8) * 0.012; // the foam washes in and out
  return mix(c, vec3(190, 222, 230) / 255.0, (1.0 - smoothstep(lap - 0.05, lap + 0.05, w)) * 0.6);
}
`;
const RIVER = /* glsl */ `
{
  float w = sampledDiffuseColor.a;
  if (w > 0.45) {
    vec2 p = vec2(vMapUv.x, 1.0 - vMapUv.y) * (board + 2.0 * rim) - rim;
    diffuseColor.rgb = mix(diffuseColor.rgb, linear(clamp(riverColor(p, w), 0.0, 1.0)), smoothstep(0.46, 0.49, w));
  }
}
`;

/** Where the middle of the river is in each row, with its steps smoothed. */
function middles(): THREE.DataTexture {
  const tall = H + 2 * ENDS, data = new Float32Array(tall), middle = (y: number): number => { const [a, b] = riverAt(Math.min(H - 1, Math.max(0, y))); return (a + b + 1) / 2; };
  for (let i = 0; i < tall; i++) data[i] = [-2, -1, 0, 1, 2].reduce((sum, d) => sum + middle(i - ENDS + d), 0) / 5;
  const texture = new THREE.DataTexture(data, 1, tall, THREE.RedFormat, THREE.FloatType);
  texture.needsUpdate = true;
  return texture;
}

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

/** Where a side's walls stand around its home castle, so the hill can carry them. The usual walls are 8 squares each way. */
function ringOf(shapes: Shapes, side: Side): THREE.Vector4 {
  const walls = wallsOf(shapes[side]), way = side === 0 ? 1 : -1;
  const span = (n: 0 | 1): [number, number] => {
    const all = walls.map(w => w[n]), low = Math.min(...all), high = Math.max(...all) + 1;
    return [(low + high) / 2 - 1, (high - low) / 2 - 4];
  };
  const [[x, wide], [y, tall]] = [span(0), span(1)];
  return new THREE.Vector4(x * way, y * way, wide, tall);
}

export interface Land { mesh: THREE.Mesh; /** Lets the river run on for this many seconds. */ flow(seconds: number): void; dispose(): void }

/** Paints the land for the board now in use. */
export function makeLand(renderer: THREE.WebGLRenderer, shapes: Shapes): Land {
  const wide = W + 2 * SIDES, tall = H + 2 * ENDS, wet = wetness();
  const target = new THREE.WebGLRenderTarget(wide * PIXELS, tall * PIXELS, {
    type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  });
  const brush = new THREE.ShaderMaterial({
    uniforms: { wet: { value: wet }, board: { value: new THREE.Vector2(W, H) }, rim: { value: new THREE.Vector2(SIDES, ENDS) },
      hills: { value: newBoard().castles.map(c => new THREE.Vector4(c.x + 1, c.y + 1, ...(c.home ? HOME_HILL : OTHER_HILL))) },
      rings: { value: newBoard().castles.map(c => (c.home ? ringOf(shapes, c.side) : new THREE.Vector4())) } },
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

  const material = new THREE.MeshStandardMaterial({ map: target.texture, roughness: 1 }), flow = { value: 0 }, middle = middles();
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { flow, middle: { value: middle }, board: { value: new THREE.Vector2(W, H) }, rim: { value: new THREE.Vector2(SIDES, ENDS) } });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${RIVER_HEAD}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${RIVER}`);
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall).rotateX(-Math.PI / 2), material);
  mesh.receiveShadow = true;
  return { mesh, flow(seconds) { flow.value += seconds; }, dispose() { mesh.geometry.dispose(); material.dispose(); target.dispose(); middle.dispose(); } };
}
