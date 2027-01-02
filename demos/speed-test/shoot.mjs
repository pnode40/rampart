// node shoot.mjs "stage=2&hold=5" out.png [width height]: a picture of one moment. Without hold it prints the report.
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
const [, , query, out, w = 1280, h = 720] = process.argv, b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => { if (m.type() !== 'log') console.log(m.type(), m.text().slice(0, 600)); });
await p.goto(`file://${import.meta.dirname}/dist/index.html?auto&${query}`); await p.waitForFunction('window.HELD||window.RESULT', null, { timeout: 560000 }); await p.screenshot({ path: out }); console.log(await p.evaluate(() => document.getElementById('report').value)); await b.close();
