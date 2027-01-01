// Throwaway: three looks of the same moment, from behind the cannon. ?style=real|mid|toon
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
const q = new URLSearchParams(location.search), STYLE = q.get('style') || 'mid', W = +(q.get('w') || 1920), H = +(q.get('h') || 1080);
const L = {
  real: { cell: .4, round: .035, seg: 1, gap: .012, jitter: .016, stone: ['#a79a85', '#958a78', '#b3a68f', '#877d6e', '#9e907a'], core: '#3a352d', rough: .95, bump: 1, detail: 1,
    roof: ['#6b3a2c', '#7b4534', '#59322a', '#744030'], tile: .34, grassA: '#566a2c', grassB: '#918a46', blade: 90000, bladeH: .34, bladeW: .022, tree: ['#45592b', '#566a30', '#6f7436'], leaf: .36,
    zen: '#3d72b0', hor: '#d3d6d2', cloud: '#fff3e0', cloudAmt: .4, fog: '#b4c0ca', fogD: .0024, sun: '#ffd9a6', sunI: 5.2, hemi: [.55, '#a9c4e6', '#6b6244'], dir: [-70, 42, 46], rock: '#8a8273', water: '#3f5a5e', exp: 1.12, sat: 1.06, con: 1.06, dust: '#b9a78c', metal: '#54483a', wood: '#5a4029' },
  mid: { cell: .5, round: .075, seg: 2, gap: .018, jitter: .02, stone: ['#d9bd8e', '#cda978', '#e4cb9c', '#bf9c70', '#d3b184'], core: '#5b4430', rough: .85, bump: .45, detail: .55,
    roof: ['#1f7f86', '#2a9197', '#186c75', '#2f9ba0'], tile: .46, grassA: '#4f7d2c', grassB: '#93a645', blade: 60000, bladeH: .36, bladeW: .035, tree: ['#37632f', '#4b7a35', '#688c3b'], leaf: .6,
    zen: '#2f80d0', hor: '#dfe6e2', cloud: '#fff6e8', cloudAmt: .41, fog: '#bfd2de', fogD: .0021, sun: '#ffdca8', sunI: 4.7, hemi: [.85, '#a8cff5', '#8a7a4a'], dir: [-70, 46, 48], rock: '#a08f78', water: '#2f8790', exp: .95, sat: 1.12, con: 1.05, dust: '#d6b98f', metal: '#7a5a30', wood: '#7a5230' },
  toon: { cell: .75, round: .16, seg: 4, gap: .03, jitter: .03, stone: ['#f2d9a6', '#eccb92', '#f7e3b8', '#e3bd84', '#efd29c'], core: '#9a7448', rough: .7, bump: 0, detail: 0,
    roof: ['#e5533d', '#ee6248', '#d94836', '#f06f52'], tile: .8, grassA: '#6cbb3c', grassB: '#8fd14f', blade: 5000, bladeH: .42, bladeW: .1, tree: ['#3f9a3f', '#52ad45', '#6abf4b'], leaf: 0,
    zen: '#3aa0ee', hor: '#cdefff', cloud: '#ffffff', cloudAmt: 0, fog: '#c4e6f7', fogD: .0013, sun: '#fff0cf', sunI: 3.5, hemi: [1.25, '#c9e8ff', '#a8cc78'], dir: [-66, 62, 52], rock: '#b9a58a', water: '#36b6d8', exp: .9, sat: 1.1, con: 1.02, dust: '#fff0d2', metal: '#4a4f5c', wood: '#b06f3a' },
}[STYLE];
let seed = 5; const R = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rr = (a, b) => a + (b - a) * R(), pick = a => a[Math.floor(R() * a.length)], col = c => new THREE.Color(c);
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const fbm = (x, y, n = 5) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * vn(x, y); x = x * 2.03 + 11; y = y * 2.03 + 7; a *= .5; } return s; };
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(W, H); document.body.append(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = STYLE === 'toon' ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = L.exp;
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(L.fog, L.fogD);
const camera = new THREE.PerspectiveCamera(32, W / H, .1, 2500); camera.position.set(-1.15, 4.35, 85.6); camera.lookAt(.6, 5.2, 0);
const sunDir = new THREE.Vector3(...L.dir).normalize();

const NOISE = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float f3(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+7.;a*=.5;}return s;}`;
// Stone, rock and wood get stains and small bumps from noise, so no picture files are needed.
function textured(mat, { bump = L.bump, detail = L.detail, scale = 2.2, moss = 0, stretch = [1, 1, 1] } = {}) {
  if (!detail && !bump) return mat;
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <fog_vertex>', `#include <fog_vertex>\nvec4 wq=vec4(transformed,1.);
#ifdef USE_INSTANCING
wq=instanceMatrix*wq;
#endif
vW=(modelMatrix*wq).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 pp=vW*${scale.toFixed(2)}*vec3(${stretch.map(v => v.toFixed(2)).join(',')});float big=f3(pp*.28),fine=f3(pp*3.2);float streak=f3(vec3(vW.x*3.,vW.y*.35,vW.z*3.));
diffuseColor.rgb*=1.+${detail.toFixed(2)}*((big-.48)*1.25+(fine-.48)*.9+(streak-.5)*.55);
float ms=${moss.toFixed(2)}*smoothstep(.42,.62,f3(vW*.9+3.))*smoothstep(4.5,0.,vW.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.16,.06),ms);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{float h=(f3(vW*${(scale * 2.4).toFixed(2)})*.6+f3(vW*${(scale * 7).toFixed(2)})*.25)*${(bump * .11).toFixed(4)};vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);vec3 r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);vec3 gr=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);normal=normalize(abs(det)*normal-gr);}`);
  }; return mat;
}
const std = (c, rough = .8, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, ...o });
function mesh(g, m, x = 0, y = 0, z = 0, parent = scene) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; }

// ---- sky ----
const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { zen: { value: col(L.zen) }, hor: { value: col(L.hor) }, cl: { value: col(L.cloud) }, sun: { value: sunDir }, amt: { value: L.cloudAmt } },
  vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 zen,hor,cl,sun;uniform float amt;${NOISE}
void main(){vec3 v=normalize(d);float h=max(v.y,0.);vec3 c=mix(hor,zen,pow(smoothstep(-.02,.42,h),.75));float sd=max(dot(v,sun),0.);c+=vec3(1.,.75,.45)*pow(sd,6.)*.22;
if(amt>0.){vec2 uv=v.xz/(h+.11);vec3 p=vec3(uv*.95,1.7);float a=f3(p+.6*f3(p*1.7)),b=f3(p+vec3(sun.xz*.22,.0)+.6*f3(p*1.7));float m=smoothstep(amt-.04,amt+.2,a)*smoothstep(.015,.1,h);float lit=clamp(.72+(a-b)*3.,.35,1.15);c=mix(c,cl*mix(vec3(.62,.68,.8),vec3(1.08),lit),m*.92);}
gl_FragColor=vec4(c,1.);}` })); scene.add(sky);
{ const s2 = new THREE.Scene(); s2.add(sky.clone()); const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(s2, 0, .1, 3000).texture; scene.environmentIntensity = STYLE === 'toon' ? .45 : .5; }
const sun = new THREE.DirectionalLight(L.sun, L.sunI); sun.position.copy(sunDir).multiplyScalar(160); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 10, far: 360 }); sun.target.position.set(0, 0, 32); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; sun.shadow.radius = 2.2; scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(L.hemi[1], L.hemi[2], L.hemi[0]));

// ---- land ----
const riverZ = x => 37 + 6 * Math.sin(x * .035 + .6), river = (x, z) => 1 - sm(3.5, 9, Math.abs(z - riverZ(x)));
const land = (x, z) => { const back = sm(-28, -230, z), side = sm(42, 190, Math.abs(x)); const rough = STYLE === 'toon' ? 2 : 6;
  const near = (fbm(x * .05 + 9, z * .05 + 3, 4) - .47) * 1.6 * (1 - sm(20, 5, Math.abs(z)) * (1 - sm(20, 30, Math.abs(x))) * .95) * (1 - sm(76, 82, z) * .9);
  const hills = back * (14 + 62 * Math.pow(fbm(x * .008 + 4, z * .008 + 1, rough), 1.35)) + side * 30 * fbm(x * .015 + 2, z * .015, rough);
  const ridge = 1 - Math.abs(fbm(x * .0062 + 31, z * .0062 + 8, 6) * 2 - 1), mount = sm(-190, -470, z) * (STYLE === 'toon' ? 42 : 92) * Math.pow(ridge, STYLE === 'toon' ? 1.5 : 2.6);
  return near + hills * .8 + mount - river(x, z) * 2.1; };
{ const g = new THREE.PlaneGeometry(1150, 760, 620, 480); g.rotateX(-Math.PI / 2); g.translate(0, 0, -250); const p = g.attributes.position, c = new Float32Array(p.count * 3), A = col(L.grassA), B = col(L.grassB), K = col(L.rock), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = land(x, z); p.setY(i, y); t.copy(A).lerp(B, sm(.3, .68, fbm(x * .045, z * .045, 4)));
    const e = 2, sl = Math.hypot(land(x + e, z) - y, land(x, z + e) - y) / e; t.lerp(K, sm(STYLE === 'toon' ? .7 : .42, .95, sl) * .85); t.lerp(K, sm(.15, .75, river(x, z)) * .7);
    const path = (1 - sm(1.2, 2.6, Math.abs(x - 1.6 * Math.sin(z * .09)))) * sm(-1, 1, z) * (1 - sm(25, 31, z)); t.lerp(col(STYLE === 'real' ? '#8b7a5c' : '#cba76d'), path * .8); c.set([t.r, t.g, t.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); const m = mesh(g, textured(std('#fff', 1, 0, { vertexColors: true }), { scale: 1.1, bump: L.bump * 1.6, detail: L.detail * .9 })); m.castShadow = false; }
{ const g = new THREE.PlaneGeometry(420, 60, 1, 1); g.rotateX(-Math.PI / 2); const w = std(L.water, STYLE === 'real' ? .12 : .18, 0, { envMapIntensity: 1.6 });
  w.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;${NOISE}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nvec2 rp=vec2(n3(vec3(vW.x*.9,1.,vW.z*3.))-.5,n3(vec3(vW.x*.8+9.,4.,vW.z*2.6))-.5);normal=normalize(normal+(viewMatrix*vec4(rp.x*.12,0.,rp.y*.16,0.)).xyz);`); };
  const m = mesh(g, w, 0, -.95, 38); m.castShadow = false; }

// ---- castle ----
const s = L.cell, CASTLE = [], n4 = Math.round(4.5 / s), th = Math.round(9 / s), kn = Math.round(6.5 / s), kh = Math.round(13 / s), wh = Math.round(5 / s);
const add = (x, y, z, along, len, part) => CASTLE.push({ x, y, z, along, len, part });
function ring(cx, zf, n, h, part, y0 = 0) { const x0 = cx - n * s / 2, p = []; for (let i = 0; i < n - 1; i++) p.push([i, 0]); for (let i = 0; i < n - 1; i++) p.push([n - 1, i]); for (let i = 0; i < n - 1; i++) p.push([n - 1 - i, n - 1]); for (let i = 0; i < n - 1; i++) p.push([0, n - 1 - i]);
  for (let y = y0; y < y0 + h; y++) for (let i = 0; i < p.length; i += 2) { const a = p[(i + y % 2) % p.length], b = p[(i + 1 + y % 2) % p.length]; add(x0 + ((a[0] + b[0]) / 2 + .5) * s, (y + .5) * s, zf - ((a[1] + b[1]) / 2 + .5) * s, a[0] === b[0] ? 'z' : 'x', 2, part); } return p.map(c => [x0 + (c[0] + .5) * s, zf - (c[1] + .5) * s]); }
const TX = 12.2, KEEPZ = -6, gate = 1.9;
function crown(cx, zf, n, h, part) { const w = ring(cx, zf + s, n + 2, 2, part, h); w.forEach((c, i) => { if (Math.floor(i / 2) % 2 === 0) add(c[0], (h + 2.5) * s, c[1], 'x', 1, part); }); }
ring(-TX, 0, n4, th, 'L'); crown(-TX, 0, n4, th, 'L'); ring(TX, 0, n4, th, 'R'); crown(TX, 0, n4, th, 'R'); ring(0, KEEPZ, kn, kh, 'K'); crown(0, KEEPZ, kn, kh, 'K');
{ const x0 = -TX + n4 * s / 2, x1 = TX - n4 * s / 2, n = Math.round((x1 - x0) / s); for (const d of [0, 1]) for (let y = 0; y < wh; y++) for (let i = y % 2 ? -1 : 0; i < n; i += 2) { const a = Math.max(i, 0), b = Math.min(i + 1, n - 1), x = x0 + ((a + b) / 2 + .5) * (x1 - x0) / n, yy = (y + .5) * s; if (Math.abs(x) < gate && yy < 2.2 + Math.sqrt(Math.max(0, gate * gate - x * x))) continue; add(x, yy, -1.2 - (d + .5) * s, 'x', b - a + 1, 'W'); }
  for (let i = 0; i < n; i += 4) for (const k of [0, 1]) if (i + k < n) add(x0 + (i + k + .5) * (x1 - x0) / n, (wh + .5) * s, -1.2 - .5 * s, 'x', 1, 'W'); }
// the moment: a ball has just gone into the foot of the left tower and it is coming over
const hit = new THREE.Vector3(-TX + .5, 2.5, 0), hinge = new THREE.Vector3(-TX - 1.1, 2.6, -.2), tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(.16, 0, .22));
const brickMat = textured(std('#fff', L.rough), { moss: STYLE === 'real' ? .55 : STYLE === 'mid' ? .25 : 0 }), groups = { 2: [], 1: [] }, V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
const falling = (v, r, power) => { v.add(new THREE.Vector3(rr(-1, 1) * power, rr(-.35, .8) * power, rr(.1, 1.7) * power)); E.set(R() * 6.3 * power, R() * 6.3 * power, R() * 6.3 * power); r.premultiply(new THREE.Quaternion().setFromEuler(E)); };
for (const b of CASTLE) { const p = new THREE.Vector3(b.x + rr(-1, 1) * L.jitter, b.y + rr(-1, 1) * L.jitter * .5, b.z + rr(-1, 1) * L.jitter), r = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, b.along === 'z' ? Math.PI / 2 : 0, rr(-1, 1) * L.jitter * .5));
  if (b.part === 'L') { const d = p.distanceTo(hit); if (d < 1.9) { if (R() < .25) continue; falling(p, r, 1.3 + R() * 1.6); } else if (p.y > 2.5) { p.sub(hinge).applyQuaternion(tilt).add(hinge); r.premultiply(tilt); const loose = Math.max(0, 1 - (b.y - 2.5) / 5.5); if (R() < .12 + loose * .55) falling(p, r, .12 + loose * 1.1 * R()); } }
  if (p.y < .2) p.y = s * .4; groups[b.len].push({ p, r, c: col(pick(L.stone)).multiplyScalar(rr(.9, 1.08)) }); }
for (let i = 0; i < 150; i++) { const a = rr(-.5, 3.6), d = Math.pow(R(), .7) * 7.5, x = -TX + Math.cos(a) * d * .95, z = .6 + Math.abs(Math.sin(a)) * d * .75; groups[R() < .55 ? 2 : 1].push({ p: new THREE.Vector3(x, land(x, z) + s * .35 + Math.max(0, 1.1 - d * .24) * R(), z), r: new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(-.5, .5), R() * 6.3, rr(-.6, .6))), c: col(pick(L.stone)).multiplyScalar(rr(.82, 1)) }); }
const M = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1);
function instanced(geo, mat, list, scaleOf) { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((o, i) => { m.setMatrixAt(i, M.compose(o.p, o.r || Q.identity(), o.s || ONE)); if (o.c) m.setColorAt(i, o.c); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; }
for (const len of [2, 1]) instanced(new RoundedBoxGeometry(len * s - L.gap * 2, s - L.gap * 2, s - L.gap * 2, L.seg, L.round), brickMat, groups[len]);
// dark fill behind the joints
const core = std(L.core, 1); const fill = (x, y, z, w, h, d, par) => mesh(new THREE.BoxGeometry(w, h, d), core, x, y, z, par);
fill(TX, th * s / 2, -n4 * s / 2, n4 * s - s * .5, th * s, n4 * s - s * .5); fill(0, kh * s / 2, KEEPZ - kn * s / 2, kn * s - s * .5, kh * s, kn * s - s * .5); fill(-TX, .55, -n4 * s / 2 - .4, n4 * s - s * .6, 1.1, n4 * s - 1.4);
for (const sx of [-1, 1]) fill(sx * (gate + 4.1), wh * s / 2, -1.2 - s, 7.9, wh * s - .1, s * 1.5); fill(0, wh * s - .35, -1.2 - s, 4, .55, s * 1.5);
{ const wood = textured(std(L.wood, .8), { stretch: [4, .4, 4], detail: L.detail * 1.2 }); const sh = new THREE.Shape(); sh.moveTo(-gate, 0); sh.lineTo(-gate, 2.2); sh.absarc(0, 2.2, gate, Math.PI, 0, true); sh.lineTo(gate, 0); mesh(new THREE.ShapeGeometry(sh, 20), std('#1b130c', 1), 0, 0, -1.3 - s);
  for (let i = -3; i <= 3; i++) { const x = i * .5, h = 2.15 + Math.sqrt(Math.max(0, gate * gate - x * x)); mesh(new RoundedBoxGeometry(.44, h, .14, 2, .03), wood, x, h / 2, -1.25 - s * .6); } for (const y of [.8, 2.3]) mesh(new THREE.BoxGeometry(3.4, .16, .2), std('#2c2a2a', .5, .7), 0, y, -1.2 - s * .5);
  const vs = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; vs.push({ p: new THREE.Vector3(Math.cos(a) * (gate + .22), 2.2 + Math.sin(a) * (gate + .22), -1.06), r: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, a)), c: col(L.stone[2]).multiplyScalar(1.06) }); } instanced(new RoundedBoxGeometry(.56, .5, .4, L.seg, L.round), brickMat, vs); }
function slit(x, y, z, w, h, par = scene) { mesh(new RoundedBoxGeometry(w + .34, h + .4, .2, 2, .05), textured(std(L.stone[2], L.rough)), x, y, z + .02, par); mesh(new THREE.BoxGeometry(w, h, .22), std('#140e0a', 1), x, y, z + .06, par); }
for (const [x, y] of [[TX, 4], [TX, 6.9], [-1.5, 8.2], [1.5, 8.2], [-1.5, 10.9], [1.5, 10.9]]) slit(x, y, x === TX ? 0 : KEEPZ, .42, 1.25);
// roofs, tile by tile
function roof(cx, y0, cz, half, h, group) { const list = [], rows = Math.round(Math.hypot(half, h) / (L.tile * .72)), sl = Math.atan2(h, half); for (let f = 0; f < 4; f++) for (let r = 0; r < rows; r++) { const k = (r + .35) / rows, w = half * (1 - k) * 2, c = Math.max(1, Math.round(w / L.tile)); for (let i = 0; i < c; i++) { const u = ((i + .5 + (r % 2 ? .25 : -.25) * (c > 1 ? 1 : 0)) / c - .5) * w; const p = new THREE.Vector3(u, h * k, half * (1 - k)); const r0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-(Math.PI / 2 - sl) + .1 + rr(-.03, .03), 0, rr(-.03, .03))); const yq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), f * Math.PI / 2); list.push({ p: p.applyQuaternion(yq), r: yq.clone().multiply(r0), c: col(pick(L.roof)).multiplyScalar(rr(.85, 1.12)) }); } }
  const g = new THREE.Group(); g.position.set(cx, y0, cz); const m = instanced(new RoundedBoxGeometry(L.tile * .97, L.tile * .98, L.tile * .2, 2, L.tile * .07), textured(std('#fff', .75), { bump: L.bump * .6 }), list); g.add(m);
  const un = mesh(new THREE.ConeGeometry(half * 1.38, h * .97, 4), std(L.roof[2], 1), 0, h * .47, 0, g); un.rotation.y = Math.PI / 4; mesh(new THREE.SphereGeometry(.2, 20, 14), std('#d9a636', .3, .9), 0, h + .15, 0, g); mesh(new THREE.CylinderGeometry(.045, .045, 1.9), std('#3b2d20', .8), 0, h + 1.1, 0, g); flag(g, 0, h + 1.65, 1.7, .8); (group || scene).add(g); return g; }
function flag(par, x, y, w, h) { const g = new THREE.PlaneGeometry(w, h, 24, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w + .5; p.setZ(i, Math.sin(u * 7) * .16 * u); p.setY(i, p.getY(i) * (1 - u * .35) - u * u * .12); } g.computeVertexNormals(); mesh(g, std(STYLE === 'toon' ? '#ffcf3a' : '#c02a20', .9, 0, { emissive: STYLE === 'toon' ? '#b98a10' : '#3a0804', side: THREE.DoubleSide }), x + w / 2 + .04, y, 0, par); }
const ry = (th + 2) * s, half = n4 * s / 2 + s * .35; roof(TX, ry, -n4 * s / 2, half, 4.3); roof(0, (kh + 2) * s, KEEPZ - kn * s / 2, kn * s / 2 * .78, 4.6);
{ const g = roof(0, 0, 0, half, 4.3); const p = new THREE.Vector3(-TX, ry, -n4 * s / 2).sub(hinge).applyQuaternion(tilt).add(hinge); g.position.copy(p); g.quaternion.copy(tilt); g.rotateX(.1); g.rotateZ(.1); }
for (const x of [-5.4, 5.4]) { const g = new THREE.PlaneGeometry(1.3, 2.9, 4, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { p.setZ(i, Math.sin(p.getY(i) * 2.4) * .05); if (p.getY(i) < -1.4) p.setY(i, p.getY(i) + (.45 - Math.abs(p.getX(i)) * .7)); } g.computeVertexNormals(); mesh(g, std(STYLE === 'toon' ? '#e5533d' : STYLE === 'mid' ? '#a3261d' : '#77211b', .95, 0, { side: THREE.DoubleSide }), x, 3.1, -1.05); mesh(new THREE.CircleGeometry(.34, 24), std('#dcae45', .5, .5), x, 3.35, -.95); }

// ---- plants ----
function leafy(m) { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;').replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*.10;\n#include <opaque_fragment>'); }; return m; }
{ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -.55, .5, .08, .55, .5, .08, 0, 1, .32], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); const list = [], A = col(L.grassA), B = col(L.grassB);
  for (let i = 0; i < L.blade; i++) { const d = 9 + 40 * Math.pow(R(), .95), a = rr(-.66, .66), x = -1.5 + Math.sin(a) * d, z = 86 - Math.cos(a) * d; if (z > 74.5 || R() < sm(34, 50, d) || river(x, z) > .12 || (Math.hypot(x - .3, z - 80.3) < 2.2)) continue; const t = L.bladeH * rr(.5, 1.35) * (.6 + .8 * vn(x * .7, z * .7)); list.push({ p: new THREE.Vector3(x, land(x, z) - .02, z), r: new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(-.3, .3), R() * 6.3, rr(-.3, .3))), s: new THREE.Vector3(L.bladeW * rr(.7, 1.4) * (1 + d * .03), t, t), c: A.clone().lerp(B, sm(.3, .68, fbm(x * .045, z * .045, 4)) * .8 + R() * .35).multiplyScalar(rr(.8, 1.35)) }); }
  const m = instanced(g, leafy(std('#fff', .9, 0, { side: THREE.DoubleSide })), list); m.castShadow = STYLE !== 'toon'; }
{ const spots = []; for (let i = 0; i < 2600 && spots.length < 340; i++) { const x = rr(-190, 190), z = rr(-230, 60); if (Math.abs(x) < 24 && z > -24) continue; if (z > 12 && Math.abs(x) < 17) continue; if (river(x, z) > .05 || fbm(x * .03 + 20, z * .03, 3) < (z > 0 ? .5 : .43)) continue; spots.push([x, z, rr(.75, 1.35)]); }
  const trunks = [], crowns = []; for (const [x, z, k] of spots) { const y = land(x, z); trunks.push({ p: new THREE.Vector3(x, y + 1.3 * k, z), s: new THREE.Vector3(k, k, k) }); const c = col(pick(L.tree)).multiplyScalar(rr(.85, 1.2)); if (STYLE === 'toon') for (const [a, b, e, f] of [[0, 3.6, 0, 1.9], [1.1, 2.9, .4, 1.3], [-1.1, 3, -.2, 1.35]]) crowns.push({ p: new THREE.Vector3(x + a * k, y + b * k, z + e * k), s: new THREE.Vector3(f * k, f * k * .92, f * k), c: c.clone().multiplyScalar(rr(.95, 1.08)) }); else crowns.push({ p: new THREE.Vector3(x, y, z), r: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, R() * 6.3, 0)), s: new THREE.Vector3(k * rr(.85, 1.15), k * rr(.95, 1.35), k * rr(.85, 1.15)), c }); }
  instanced(new THREE.CylinderGeometry(.16, .3, 2.7, 8), std(L.wood, 1), trunks);
  if (STYLE === 'toon') instanced(new THREE.IcosahedronGeometry(1, 4), std('#fff', .85), crowns); else { const pos = [], nor = [], n = STYLE === 'real' ? 1100 : 480; for (let i = 0; i < n; i++) { const lobe = [[0, 4.1, 0, 1.75], [1.15, 3.3, .5, 1.25], [-1.15, 3.4, -.3, 1.25], [.2, 3.1, -1.1, 1.2], [-.2, 3, 1.1, 1.2]][i % 5]; const d = new THREE.Vector3(R() - .5, R() - .42, R() - .5).normalize(), c = d.clone().multiplyScalar(lobe[3] * rr(.72, 1.08)).add(new THREE.Vector3(lobe[0], lobe[1], lobe[2])); const u = new THREE.Vector3(R() - .5, R() - .5, R() - .5).cross(d).normalize().multiplyScalar(L.leaf * rr(.6, 1.1)), w = new THREE.Vector3(R() - .5, R() - .5, R() - .5).cross(u).normalize().multiplyScalar(L.leaf * rr(.6, 1.1)); for (const v of [[-1, -1], [1, -1], [0, 1.1]]) { pos.push(c.x + u.x * v[0] + w.x * v[1], c.y + u.y * v[0] + w.y * v[1], c.z + u.z * v[0] + w.z * v[1]); nor.push(d.x, d.y, d.z); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); instanced(g, leafy(std('#fff', .95, 0, { side: THREE.DoubleSide })), crowns); } }
if (STYLE === 'toon') { const puffs = []; for (const [x, y, z, k] of [[-150, 92, -420, 1.3], [95, 108, -460, 1.5], [215, 80, -400, 1.1], [-20, 128, -480, .9]]) for (let i = 0; i < 8; i++) puffs.push({ p: new THREE.Vector3(x + (i - 3.5) * 9 * k, y + rr(-2, 5) * k, z + rr(-5, 5)), s: new THREE.Vector3(1, .78, 1).multiplyScalar(k * (13 - Math.abs(i - 3.5) * 2.1)) }); const m = instanced(new THREE.IcosahedronGeometry(1, 5), std('#ffffff', 1, 0, { emissive: '#9fc4dd', emissiveIntensity: .35, fog: false }), puffs); m.castShadow = m.receiveShadow = false; }
{ const list = []; for (let i = 0; i < 260; i++) { const x = rr(-60, 60), z = riverZ(x) + (R() < .5 ? -1 : 1) * rr(5, 8.5), k = rr(.15, .75); list.push({ p: new THREE.Vector3(x, land(x, z) + k * .1, z), r: new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)), s: new THREE.Vector3(k * 1.3, k * .8, k), c: col(L.rock).multiplyScalar(rr(.75, 1.15)) }); } instanced(new THREE.IcosahedronGeometry(1, STYLE === 'toon' ? 3 : 1), textured(std('#fff', .95)), list); }

// ---- cannon ----
{ const g = new THREE.Group(); const gy = 1.15; g.position.set(.25, gy, 79); g.rotation.y = -.107; scene.add(g); const fat = STYLE === 'toon' ? 1.28 : 1, iron = std(L.metal, STYLE === 'toon' ? .45 : .36, STYLE === 'toon' ? .35 : .92, { envMapIntensity: 1.7 }), wood = textured(std(L.wood, .8), { stretch: [1, 5, .6], scale: 3.2, detail: L.detail * 1.3 }), band = std('#26242a', .45, .8);
  if (STYLE !== 'toon') textured(iron, { bump: .025, detail: .3, scale: 3 });
  const pr = [[0, -1.62], [.07, -1.6], [.12, -1.52], [.1, -1.42], [.06, -1.36], [.2, -1.32], [.33, -1.26], [.37, -1.2], [.37, -1.1], [.34, -1.08], [.33, -.5], [.36, -.48], [.36, -.38], [.32, -.36], [.27, .7], [.3, .72], [.3, .8], [.26, .82], [.235, 1.5], [.29, 1.56], [.31, 1.66], [.28, 1.76], [.16, 1.76], [.15, .9]].map(([r, y]) => new THREE.Vector2(r * fat, y));
  const b = new THREE.Group(); b.position.set(0, 1.62, 0); b.rotation.x = -Math.PI / 2 + .36; g.add(b); mesh(new THREE.LatheGeometry(pr, 56), iron, 0, 0, 0, b); const tr = mesh(new THREE.CylinderGeometry(.11, .11, 1.25, 20), iron, 0, 0, 0, b); tr.rotation.z = Math.PI / 2;
  for (const x of [-.5, .5]) { const sh = new THREE.Shape(); sh.moveTo(-1, .1); sh.lineTo(.95, .55); sh.lineTo(.95, .95); sh.lineTo(.35, 1.02); sh.lineTo(.2, 1.2); sh.lineTo(-.35, 1.2); sh.lineTo(-.5, 1); sh.lineTo(-1.5, .45); sh.lineTo(-1.5, .1); const e = new THREE.ExtrudeGeometry(sh, { depth: .16 * fat, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 2 }); e.rotateY(Math.PI / 2); mesh(e, wood, x - .08, .42, 0, g);
    const wh = new THREE.Group(); wh.position.set(x * 1.72, .85, -.1); g.add(wh); const t = mesh(new THREE.TorusGeometry(.78, .085 * fat, 12, 48), wood, 0, 0, 0, wh); t.rotation.y = Math.PI / 2; const t2 = mesh(new THREE.CylinderGeometry(.87, .87, .13 * fat, 48, 1, true), band, 0, 0, 0, wh); t2.rotation.z = Math.PI / 2; const hb = mesh(new THREE.CylinderGeometry(.16, .19, .36, 20), band, 0, 0, 0, wh); hb.rotation.z = Math.PI / 2; for (let i = 0; i < 10; i++) { const sp = mesh(new RoundedBoxGeometry(.085 * fat, .72, .085 * fat, 2, .02), wood, 0, 0, 0, wh); sp.rotation.x = i * Math.PI / 5; sp.translateY(.4); } }
  for (const z of [.9, -.5]) mesh(new RoundedBoxGeometry(.95, .18, .2, 2, .03), wood, 0, .78, z, g);
  const ball = std(STYLE === 'toon' ? '#3a3f4b' : '#2b2a2b', .42, .8, { envMapIntensity: 1.5 }); for (const [x, y, z] of [[0, 0, 0], [.36, 0, 0], [.72, 0, 0], [.18, 0, -.31], [.54, 0, -.31], [.36, 0, -.62], [.18, .29, -.1], [.54, .29, -.1], [.36, .29, -.41], [.36, .58, -.2]]) mesh(new THREE.SphereGeometry(.18, 28, 20), ball, 1.55 + x, .18 + y, .15 + z, g); }

{ const own = []; const S2 = L.cell * 1.05, zf = 76.2; for (let y = 0; y < Math.round(2.05 / S2); y++) for (let i = -Math.round(13 / S2); i < 13 / S2; i += 2) { const x = (i + (y % 2 ? 1 : 0)) * S2, yy = .3 + (y + .5) * S2; if (Math.abs(x - .5) < 1.0 && yy > 1.5) continue; for (const d of [0, 1]) own.push({ p: new THREE.Vector3(x + rr(-.01, .01), yy, zf + d * S2), c: col(pick(L.stone)).multiplyScalar(rr(.85, 1.05)) }); }
  const top = .3 + Math.round(2.05 / S2) * S2, m = Math.round(1.1 / S2); for (let x = -12; x < 12; x += 2.3) if (Math.abs(x - .5) > 1.5) for (let k = 0; k < m; k++) for (const d of [0, 1]) for (let y = 0; y < Math.max(1, Math.round(.62 / S2)); y++) own.push({ p: new THREE.Vector3(x + (k - m / 2) * S2, top + (y + .5) * S2, zf + d * S2), c: col(pick(L.stone)).multiplyScalar(rr(.9, 1.08)), one: 1 });
  for (const one of [0, 1]) instanced(new RoundedBoxGeometry((one ? 1 : 2) * S2 - L.gap * 2, S2 - L.gap * 2, S2 - L.gap * 2, L.seg, L.round), brickMat, own.filter(o => !!o.one === !!one));
  const deck = textured(std(L.stone[1], .95)); for (let i = -9; i < 9; i++) for (let j = 0; j < 7; j++) mesh(new RoundedBoxGeometry(1.36, .3, 1.16, 2, .05), deck, i * 1.4 + (j % 2) * .7, 1.0, 77.9 + j * 1.2); }
// ---- the second ball in the air, its line, and dust ----
{ const v = 32, e = 27 / 57.3, pts = []; let end; for (let t = .06; t <= 2.2; t += .02) { end = new THREE.Vector3(.45 + 3.05 * t + .5 * t * t, 3.45 + v * Math.sin(e) * t - 4.905 * t * t, 77.4 - v * Math.cos(e) * t); pts.push(end); } const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, 160, 1, 6), a = new Float32Array(g.attributes.position.count * 4); { const gp = g.attributes.position, o = new THREE.Vector3(); for (let i = 0; i < gp.count; i++) { c.getPointAt(Math.floor(i / 7) / 160, o); const k = .0011 * o.distanceTo(camera.position); gp.setXYZ(i, o.x + (gp.getX(i) - o.x) * k, o.y + (gp.getY(i) - o.y) * k, o.z + (gp.getZ(i) - o.z) * k); } } for (let i = 0; i < a.length / 4; i++) a.set([1, .96, .85, .08 + .8 * Math.pow(Math.floor(i / 7) / 160, 1.1)], i * 4); g.setAttribute('color', new THREE.BufferAttribute(a, 4)); const l = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false })); l.userData.late = 1; scene.add(l); mesh(new THREE.SphereGeometry(.5, 32, 24), std('#232225', .4, .8), end.x, end.y, end.z); }
{ const P = [], C = [], S = [], n = STYLE === 'toon' ? 46 : 120; for (let i = 0; i < n; i++) { const a = R() * 6.3, d = Math.pow(R(), .6) * 4.6; P.push(-TX + .4 + Math.cos(a) * d, 1 + Math.pow(R(), 1.4) * 5.2 * (1 - d / 8), 1.6 + Math.sin(a) * d * .55); S.push(rr(1.6, 4.2) * (STYLE === 'toon' ? .62 : 1)); C.push(R()); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('sz', new THREE.Float32BufferAttribute(S, 1)); g.setAttribute('sd', new THREE.Float32BufferAttribute(C, 1));
  scene.add(new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: col(L.dust) }, px: { value: H / (2 * Math.tan(16 / 57.2958)) }, toon: { value: STYLE === 'toon' ? 1 : 0 } }, vertexShader: 'attribute float sz,sd;varying float v;uniform float px;void main(){v=sd;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=sz*px/-p.z;}',
    fragmentShader: `varying float v;uniform vec3 c;uniform float toon;${NOISE}void main(){vec2 p=gl_PointCoord*2.-1.;p.y=-p.y;float r=length(p);if(r>1.)discard;float n=f3(vec3(p*1.9+v*40.,v*9.));float a=toon>.5?smoothstep(.96,.9,r)*.82:smoothstep(1.,.15,r+.55*(n-.45))*.34;float l=.72+.34*(dot(p,normalize(vec2(-.8,.75))))+(1.-toon)*(n-.45)*.7;gl_FragColor=vec4(c*mix(l,.86+.16*l,toon),a);}` }))); }

// ---- draw ----
const comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 })); comp.addPass(new RenderPass(scene, camera));
const ao = new GTAOPass(scene, camera, W, H); ao.updateGtaoMaterial({ radius: STYLE === 'toon' ? 1.1 : .9, distanceExponent: 1.4, thickness: 1, scale: 1.15, samples: 16 }); ao.blendIntensity = STYLE === 'toon' ? .7 : .95; comp.addPass(ao);
comp.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), STYLE === 'real' ? .12 : .14, .5, .92)); comp.addPass(new OutputPass());
comp.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null }, sat: { value: L.sat }, con: { value: L.con }, vig: { value: STYLE === 'toon' ? .1 : .3 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D tDiffuse;uniform float sat,con,vig;void main(){vec3 c=texture2D(tDiffuse,u).rgb;float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,sat);c=(c-.5)*con+.5;vec2 p=u-.5;c*=1.-vig*dot(p,p)*1.6;gl_FragColor=vec4(c,1.);}' }));
comp.render(); console.log('bricks', CASTLE.length, 'triangles', renderer.info.render.triangles); window.READY = true;
