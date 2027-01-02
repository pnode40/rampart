import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCastle, hitCastle } from './castle.js';
for (const size of ['small', 'big', 'huge', 'grand']) test(size, () => {
  const c = buildCastle(size); console.log(size, c.bricks.length, 'bricks');
  const seen = new Set(c.bricks.map(b => [b.x, b.y, b.z, b.kind].map(v => v.toFixed(2)).join())); assert.equal(seen.size, c.bricks.length, 'two bricks in one place');
  const grid = new Map(), hits = new Set(); // stone bricks must not overlap, or the physics would throw them apart
  c.bricks.forEach((b, i) => { if (b.kind) return; for (let x = b.x - b.w / 2 + .1; x < b.x + b.w / 2; x += .2) for (let z = b.z - b.d / 2 + .1; z < b.z + b.d / 2; z += .2) { const k = [Math.floor(x / .2), Math.floor(z / .2), Math.round(b.y / .45 * 2)].join(), o = grid.get(k); if (o !== undefined && o !== i) { const q = c.bricks[o]; if (Math.min(b.x + b.w / 2, q.x + q.w / 2) - Math.max(b.x - b.w / 2, q.x - q.w / 2) > .03 && Math.min(b.z + b.d / 2, q.z + q.d / 2) - Math.max(b.z - b.d / 2, q.z - q.d / 2) > .03) hits.add(c.parts[b.part].name + ' / ' + c.parts[q.part].name); } grid.set(k, i); } });
  assert.deepEqual([...hits], []);
  const left = c.parts.find(p => p.name === (size === 'grand' ? 'outer tower' : 'left tower')), count = id => c.by[id].filter(i => c.standing[i]).length, before = count(left.id);
  const first = hitCastle(c, ...c.aims[0]); assert.ok(first.blasted.length > 5); assert.equal(first.toppled.length, 0, 'one hit should not fell a tower');
  let fell = 0; for (let i = 1; i < 3; i++) fell += hitCastle(c, ...c.aims[i]).toppled.length;
  assert.ok(fell >= 2, 'three hits fell the tower and what stands on it'); assert.ok(count(left.id) < before * .4);
  for (const a of c.aims.slice(3)) hitCastle(c, ...a);
  c.bricks.forEach((b, i) => { if (c.standing[i] && !b.base) assert.ok(b.sup.some(s => c.standing[s]), 'a brick hangs in the air'); });
});
