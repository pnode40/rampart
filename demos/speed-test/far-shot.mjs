// node far-shot.mjs out.png width height "side=1": serves this folder with Vite and takes the far picture.
import { createRequire } from 'node:module'; import { createServer } from 'vite'; const { chromium } = createRequire(import.meta.url)('playwright');
const [, , out, w = 1280, h = 720, query = ''] = process.argv, s = await createServer({ root: import.meta.dirname, server: { port: 0 }, logLevel: 'error', cacheDir: `/tmp/vite-${process.pid}` }); await s.listen();
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => { if (/^(bricks|THREE)/.test(m.text())) console.log(m.text().slice(0, 400)); });
await p.goto(`http://localhost:${s.httpServer.address().port}/far.html?${query}`); await p.waitForFunction(() => document.title === 'READY', null, { timeout: 50000 }); await p.screenshot({ path: out }); await b.close(); await s.close(); process.exit();
