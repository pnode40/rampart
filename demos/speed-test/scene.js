// The picture: rough stone of look 1 in the colours of look 2. Everything is drawn from code, no picture files.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

let seed = 5; export const R = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const rr = (a, b) => a + (b - a) * R();
const pick = a => a[Math.floor(R() * a.length)], col = c => new THREE.Color(c);
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
// wrap makes the noise repeat, for textures
const vn = (x, y, wrap = 1e9) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), m = a => wrap === 1e9 ? a : ((a % wrap) + wrap) % wrap; return (hash(m(i), m(j)) * (1 - u) + hash(m(i + 1), m(j)) * u) * (1 - v) + (hash(m(i), m(j + 1)) * (1 - u) + hash(m(i + 1), m(j + 1)) * u) * v; };
const fbm = (x, y, n = 5) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * vn(x, y); x = x * 2.03 + 11; y = y * 2.03 + 7; a *= .5; } return s; };
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const STONE = ['#d2b78b', '#c3a47a', '#dbc499', '#b3966f', '#cbae84', '#a98f6d'], ROOF = ['#1f7f86', '#2a9197', '#186c75', '#2f9ba0'];
const std = (c, rough = .8, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, ...o });
export const SUN = new THREE.Vector3(-70, 52, 62).normalize();

/** Repeating rough-stone picture: red is stains, green is grain, blue and alpha are the slope of the surface. */
function grainTexture() {
  const N = 256, h = new Float32Array(N * N), d = new Uint8Array(N * N * 4), rep = (x, y, f0, n) => { let s = 0, a = .5; for (let k = 0, f = f0; k < n; k++, f *= 2) { s += a * vn(x / N * f + k * 17, y / N * f + k * 31, f); a *= .55; } return s; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = rep(x, y, 8, 5);
  const at = (x, y) => h[((y + N) % N) * N + (x + N) % N], b = v => Math.max(0, Math.min(255, v));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) d.set([b(rep(x, y, 4, 3) * 255), b(at(x, y) * 255), b(128 + (at(x - 1, y) - at(x + 1, y)) * 900), b(128 + (at(x, y - 1) - at(x, y + 1)) * 900)], (y * N + x) * 4);
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
let grain;
/** Brick surface. bevel: paint worn edges onto plain boxes, which is far cheaper than round ones. */
export function stoneMaterial(bevel, seeded = true) {
  grain ??= grainTexture(); const m = std('#fff', .93); m.normalMap = grain; m.normalScale.set(1, 1);
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${seeded ? 'attribute float seed;' : 'const float seed=.3;'}varying vec2 vB;varying vec2 vG;`).replace('#include <uv_vertex>', '#include <uv_vertex>\nvB=uv;vG=uv*vec2(.55,.3)+vec2(seed*7.3,seed*3.1);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;varying vec2 vG;')
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec4 gr=texture2D(normalMap,vG);vec2 ed=min(vB,1.-vB)*vec2(2.,1.);diffuseColor.rgb*=.62+.5*gr.r+.42*gr.g;${bevel ? 'float ew=.075+.05*(gr.g-.5);diffuseColor.rgb*=mix(.42,1.,smoothstep(0.,ew,min(ed.x,ed.y)));' : ''}`)
      .replace('#include <normal_fragment_maps>', `vec3 mapN=vec3((gr.b-.5)*1.5,(gr.a-.5)*1.5,1.);${bevel ? 'vec2 away=sign(vB-.5)*(1.-smoothstep(vec2(0.),vec2(.1),ed));mapN.xy+=away*.55;' : ''}normal=normalize(tbn*normalize(mapN));`);
  }; return m;
}

/** far: the raised view from a long way off, without your own wall and grass up close. */
export function makeWorld(renderer, far = false) {
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#bfd2de', .0021);
  const mesh = (g, m, x = 0, y = 0, z = 0, par = scene) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
  const M = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
  const many = (g, m, list) => { const o = new THREE.InstancedMesh(g, m, list.length); list.forEach((e, i) => { o.setMatrixAt(i, M.compose(e.p, e.r || Q0, e.s || ONE)); if (e.c) o.setColorAt(i, e.c); }); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; scene.add(o); return o; };
  const turn = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));

  const NOISE = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float f3(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+7.;a*=.5;}return s;}`;
  // The sky is worked out once into a cube picture; drawing it is then almost free.
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { zen: { value: col('#2f80d0') }, hor: { value: col('#dfe6e2') }, cl: { value: col('#fff6e8') }, sun: { value: SUN } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 zen,hor,cl,sun;${NOISE}
void main(){vec3 v=normalize(d);float h=max(v.y,0.);vec3 c=mix(hor,zen,pow(smoothstep(-.02,.42,h),.75));c+=vec3(1.,.75,.45)*pow(max(dot(v,sun),0.),6.)*.22;
vec3 p=vec3(v.xz/(h+.11)*.95,1.7);float a=f3(p+.6*f3(p*1.7)),b=f3(p+vec3(sun.xz*.22,0.)+.6*f3(p*1.7));float m=smoothstep(.37,.61,a)*smoothstep(.015,.1,h),lit=clamp(.72+(a-b)*3.,.35,1.15);
gl_FragColor=vec4(mix(c,cl*mix(vec3(.62,.68,.8),vec3(1.08),lit),m*.92),1.);}` });
  const skyScene = new THREE.Scene(); skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), skyMat));
  const cube = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); new THREE.CubeCamera(.1, 200, cube).update(renderer, skyScene);
  scene.background = cube.texture; const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromCubemap(cube.texture).texture; scene.environmentIntensity = .5; pm.dispose();

  const sun = new THREE.DirectionalLight('#ffdca8', 4.7); sun.position.copy(SUN).multiplyScalar(far ? 330 : 170); sun.castShadow = true; sun.shadow.mapSize.set(far ? 4096 : 2048, far ? 4096 : 2048);
  const sh = far ? 175 : 52; Object.assign(sun.shadow.camera, { left: -sh, right: sh, top: sh, bottom: -sh, near: 20, far: far ? 660 : 330 }); sun.target.position.set(0, 4, far ? 60 : 18); sun.shadow.bias = -.0005; sun.shadow.normalBias = .06; scene.add(sun, sun.target, new THREE.HemisphereLight('#a8cff5', '#8a7a4a', .85));

  // ---- land ----
  const road = z => 9 * Math.sin((z - 23) * .018) * sm(23, 90, z);
  const riverZ = x => far ? 92 + 16 * Math.sin(x * .017 + .6) : 36 + 5 * Math.sin(x * .035 + .6), river = (x, z) => 1 - sm(far ? 8 : 3.5, far ? 17 : 9, Math.abs(z - riverZ(x)));
  const land = (x, z) => { const back = far ? sm(-105, -330, z) : sm(-52, -250, z), side = far ? sm(95, 300, Math.abs(x)) : sm(44, 190, Math.abs(x)), flat = far ? (1 - sm(76, 105, Math.abs(x))) * sm(-125, -100, z) * (1 - sm(32, 55, z)) : (1 - sm(24, 36, Math.abs(x))) * sm(-62, -48, z) * (1 - sm(14, 26, z));
    if (far) return Math.max(-.4, (fbm(x * .017 + 9, z * .017 + 3, 5) - .4) * 13) * (1 - flat) * (1 - river(x, z)) + back * (10 + 70 * Math.pow(fbm(x * .006 + 4, z * .006 + 1, 6), 1.35)) + side * 34 * fbm(x * .01 + 2, z * .01, 6) + sm(-260, -520, z) * 105 * Math.pow(1 - Math.abs(fbm(x * .0055 + 31, z * .0055 + 8, 6) * 2 - 1), 2.4) - river(x, z) * 2.4;
    const near = (fbm(x * .05 + 9, z * .05 + 3, 4) - .47) * 1.6 * (1 - flat) * (1 - sm(62, 68, z) * .95);
    const hills = back * (14 + 62 * Math.pow(fbm(x * .008 + 4, z * .008 + 1, 6), 1.35)) + side * 30 * fbm(x * .015 + 2, z * .015, 6), ridge = 1 - Math.abs(fbm(x * .0062 + 31, z * .0062 + 8, 6) * 2 - 1);
    return near + hills * .8 + sm(-210, -480, z) * 92 * Math.pow(ridge, 2.6) - river(x, z) * 2.1; };
  { const g = far ? new THREE.PlaneGeometry(1700, 1300, 600, 540) : new THREE.PlaneGeometry(1150, 760, 420, 320); g.rotateX(-Math.PI / 2); g.translate(0, 0, far ? -130 : -250); const p = g.attributes.position, c = new Float32Array(p.count * 3), A = col('#4f7d2c'), B = col('#93a645'), K = col('#a08f78'), D = col('#cba76d'), t = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = land(x, z); p.setY(i, y); t.copy(A).lerp(B, sm(.3, .68, fbm(x * .045, z * .045, 4))); const sl = Math.hypot(land(x + 2, z) - y, land(x, z + 2) - y) / 2;
      t.lerp(K, sm(.42, .95, sl) * .85).lerp(K, sm(.15, .75, river(x, z)) * .7).lerp(D, far ? (1 - sm(2.2, 4, Math.abs(x - road(z)))) * sm(18, 24, z) * (1 - river(x, z)) * .85 : (1 - sm(1.2, 2.8, Math.abs(x - 1.6 * Math.sin(z * .09)))) * sm(-1, 1, z) * (1 - sm(24, 30, z)) * .8); c.set([t.r, t.g, t.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); stoneMaterial(false, false); const m = std('#fff', 1, 0, { vertexColors: true });
    m.onBeforeCompile = s => { s.uniforms.gt = { value: grain }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;uniform sampler2D gt;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.5+.55*texture2D(gt,vG*.021).r+.5*texture2D(gt,vG*.17).g;'); };
    mesh(g, m).castShadow = false; }
  { const g = new THREE.PlaneGeometry(far ? 1400 : 420, far ? 130 : 60); g.rotateX(-Math.PI / 2); mesh(g, std('#2f8790', .18, 0, { envMapIntensity: 1.6 }), 0, far ? -1.1 : -.95, far ? 92 : 37).castShadow = false; }
  // ---- plants and rocks ----
  const leafy = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); }; return m; };
  if (!far) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -.55, .5, .08, .55, .5, .08, 0, 1, .32], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, .2, 0, 1, .2, 0, 1, .2, 0, 1, .2, 0, 1, .2], 3)); g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
    const list = [], A = col('#3f7a22'), B = col('#8fae3c'); for (let i = 0; i < 36000; i++) { const x = rr(-20, 20), z = 66 - 24 * Math.pow(R(), .8); if (river(x, z) > .12) continue; const k = rr(.6, 1.3); list.push({ p: new THREE.Vector3(x, land(x, z) - .03, z), r: turn(rr(-.3, .3), R() * 6.3, 0), s: new THREE.Vector3(.04, .38 * k, .38 * k), c: A.clone().lerp(B, R()) }); }
    many(g, leafy(std('#fff', .9, 0, { side: THREE.DoubleSide })), list).castShadow = false; }
  { const trunks = [], crowns = [], spots = []; if (far) for (let i = 0; i < 12000 && spots.length < 1700; i++) { const x = rr(-330, 330), z = rr(-330, 330); if (Math.abs(x) < 78 && z > -105 && z < 82) continue; if (river(x, z) > .02 || Math.abs(x - road(z)) < 7 || fbm(x * .022 + 5, z * .022, 3) < .47 || (z > 120 && x > 5 && x < 75) || (z > 205 && x > -45 && x < 75)) continue; spots.push([x, z, rr(.8, 1.6)]); }
    else for (let i = 0; i < 2600 && spots.length < 260; i++) { const x = rr(-170, 170), z = rr(-230, 52); if (Math.abs(x) < 29 && z > -52) continue; if (river(x, z) > .05 || fbm(x * .03 + 5, z * .03, 3) < .42) continue; spots.push([x, z, rr(.75, 1.5)]); }
    for (const [x, z, k] of spots) { const y = land(x, z), s = new THREE.Vector3(k, k, k); trunks.push({ p: new THREE.Vector3(x, y + 1.3 * k, z), s }); crowns.push({ p: new THREE.Vector3(x, y, z), s, r: turn(0, R() * 6.3, 0), c: col(pick(['#37632f', '#4b7a35', '#688c3b'])).multiplyScalar(rr(.85, 1.15)) }); }
    many(new THREE.CylinderGeometry(.16, .3, 2.7, 7), std('#6b4a2e', 1), trunks);
    const pos = [], nor = [], v = new THREE.Vector3(), e = new THREE.Vector3(); for (let i = 0; i < 420; i++) { const lobe = [[0, 4.1, 0, 1.7], [1, 3.3, .3, 1.25], [-1, 3.4, -.2, 1.3], [.1, 3.2, 1, 1.2], [0, 5.2, 0, 1.1]][i % 5]; v.randomDirection(); const c = v.clone().multiplyScalar(lobe[3] * rr(.8, 1.05)).add(e.set(lobe[0], lobe[1], lobe[2]));
      for (let k = 0; k < 3; k++) { const q = new THREE.Vector3().randomDirection().multiplyScalar(.5).add(c); pos.push(q.x, q.y, q.z); const n = v.clone().multiplyScalar(.8).add(e.set(0, .5, 0)).normalize(); nor.push(n.x, n.y, n.z); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); many(g, leafy(std('#fff', .95, 0, { side: THREE.DoubleSide })), crowns); }
  { const list = []; for (let i = 0; i < 180; i++) { const x = far ? rr(-150, 150) : rr(-60, 60), z = riverZ(x) + (R() < .5 ? -1 : 1) * (far ? rr(11, 16) : rr(5, 8.5)), k = rr(.15, .8) * (far ? 2 : 1); list.push({ p: new THREE.Vector3(x, land(x, z) + k * .1, z), r: turn(0, R() * 6, 0), s: new THREE.Vector3(k * 1.3, k * .8, k), c: col('#a08f78').multiplyScalar(rr(.8, 1.1)) }); } many(new THREE.SphereGeometry(1, 14, 10), std('#fff', .95), list); }

  // ---- your own wall and cannon, close to the camera ----
  if (!far) { const list = [], s = .5; for (let y = 0; y < 6; y++) for (let i = -14; i < 14; i++) { const gap = y >= 4; if (gap && ((i + 40) % 5 > 1 || Math.abs(i * 1.02) < 1.6)) continue; list.push({ p: new THREE.Vector3((i + (y % 2) * .5 + .5) * 1.02, .25 + y * s, 67.2), c: col(pick(STONE)).multiplyScalar(rr(.9, 1.08)) }); }
    const g = new RoundedBoxGeometry(.99, .47, .8, 2, .06); g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from(list, () => R()), 1)); many(g, stoneMaterial(false), list); mesh(new THREE.BoxGeometry(30, .4, 7), std('#b3966f', 1), 0, .8, 71.2); }
  const cannon = new THREE.Group(); cannon.position.set(1.2, 1, 69); scene.add(cannon);
  const iron = std('#3b3734', .42, .85), wood = std('#7a4f2e', .8), brass = std('#b98a3c', .35, .9), barrel = new THREE.Group(); barrel.position.y = 1.35; cannon.add(barrel);
  { const g = new THREE.LatheGeometry([[0, -1.5], [.1, -1.45], [.1, -1.35], [.2, -1.28], [.36, -1.2], [.36, -1.08], [.33, -1.05], [.31, -.3], [.34, -.28], [.34, -.18], [.3, -.16], [.25, 1.05], [.3, 1.08], [.31, 1.25], [.2, 1.27], [.17, 1.1], [0, 1.1]].map(p => new THREE.Vector2(...p)), 40); g.rotateX(-Math.PI / 2); mesh(g, iron, 0, 0, 0, barrel); for (const z of [-.23, .28]) { const t = mesh(new THREE.TorusGeometry(z < 0 ? .34 : .36, .025, 8, 40), brass, 0, 0, z < 0 ? .23 : -1.15, barrel); t.scale.setScalar(z < 0 ? 1 : .86); } }
  for (const x of [-.48, .48]) { mesh(new RoundedBoxGeometry(.16, .75, 2, 2, .05), wood, x, .85, .25, cannon); const w = new THREE.Group(); w.position.set(x * 1.6, .62, 0); cannon.add(w); mesh(new THREE.TorusGeometry(.56, .07, 10, 36), wood, 0, 0, 0, w).rotation.y = Math.PI / 2; for (let i = 0; i < 6; i++) { const q = mesh(new THREE.BoxGeometry(.06, 1.1, .07), wood, 0, 0, 0, w); q.rotation.x = i * Math.PI / 6; } }
  if (far) { const s = .9, list = [], z0 = riverZ(road(92)), x0 = road(z0); for (let i = -20; i <= 20; i++) for (let y = 0; y < 3; y++) for (const d of [-3.6, 3.6]) if (y > 1 || Math.abs(Math.abs(i) - 7) < 2 || Math.abs(i) > 15) list.push({ p: new THREE.Vector3(x0 + d, -1.2 + y * s, z0 + i * s), c: col(pick(STONE)) }); many(new THREE.BoxGeometry(.9, .88, .88), stoneMaterial(false, false), list); mesh(new THREE.BoxGeometry(6.6, .5, 37), std('#b3966f', 1), x0, .35, z0); }
  return { scene, cannon, barrel, sun, land };
}
