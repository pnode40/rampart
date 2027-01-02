// Uses the packages installed in ../speed-test, so there is one set to keep up to date.
// node build.mjs: writes dist/index.html, one file with everything in it.
import { readFileSync } from 'node:fs';
import { build } from '../speed-test/node_modules/vite/dist/node/index.js';
import { viteSingleFile } from '../speed-test/node_modules/vite-plugin-singlefile/dist/esm/index.js';
const mods = new URL('../speed-test/node_modules/', import.meta.url).pathname;
const credit = readFileSync(new URL('../../game/LICENSE-castle-defense.txt', import.meta.url), 'utf8').replaceAll('--', '- -');
await build({ logLevel: 'warn', configFile: false, base: './', root: import.meta.dirname, resolve: { alias: [{ find: /^three$/, replacement: mods + 'three/build/three.module.js' }, { find: /^three\/addons\//, replacement: mods + 'three/examples/jsm/' }, { find: '@dimforge/rapier3d-simd-compat', replacement: mods + '@dimforge/rapier3d-simd-compat' }] },
  plugins: [{ name: 'credit', transformIndexHtml: h => h.replace('</head><body>', () => `</head><body>\n<!-- Uses three.js (MIT, threejs.org) and Rapier (Apache-2.0, rapier.rs). Cannon and wall sounds adapted from castle-defense:\n${credit}-->`) }, viteSingleFile()], build: { chunkSizeWarningLimit: 9000, emptyOutDir: true } });
console.log('built');
