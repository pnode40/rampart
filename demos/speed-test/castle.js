// The castle as data: every brick, what holds it up, and what falls when some are gone. No browser code.
// Front faces +z. Metres. One cell is .45 m; a normal brick is two cells long.
export const CELL = .45;
const S = CELL;

export function buildCastle(size, scale = 1) {
  const bricks = [], parts = [];
  const part = (name, parent, tower) => { const p = { id: parts.length, name, parent, tower, rows: [], kids: [], cells: new Map(), fallen: 1e9, cx: 0, cz: 0 }; parts.push(p); if (parent) parent.kids.push(p); return p; };
  const key = (x, z, r) => `${x},${z},${r}`;
  // cells: one or two [x, z] cells in the part's own grid; side: 0 front, 1 right, 2 back, 3 left, -1 none
  function put(p, r, cells, ox, oy, oz, side = -1, kind = 0) {
    const i = bricks.length, a = cells[0], b = cells[cells.length - 1], sup = new Set();
    for (const c of cells) { const k = p.cells.get(key(c[0], c[1], r - 1)); if (k !== undefined) sup.add(k); }
    if (!sup.size) for (const c of cells) for (let dx = -1; dx < 2; dx++) for (let dz = -1; dz < 2; dz++) { const k = p.cells.get(key(c[0] + dx, c[1] + dz, r - 1)); if (k !== undefined) sup.add(k); }
    const w = (Math.abs(a[0] - b[0]) + 1) * S, d = (Math.abs(a[1] - b[1]) + 1) * S;
    bricks.push({ x: ox + ((a[0] + b[0]) / 2 + .5) * S, y: oy + (r + .5) * S, z: oz - ((a[1] + b[1]) / 2 + .5) * S, w, h: S, d, q: null, kind, part: p.id, row: r, side, sup: [...sup] });
    for (const c of cells) p.cells.set(key(c[0], c[1], r), i);
    const row = p.rows[r] ??= { all: 0, left: 0, sides: [0, 0, 0, 0], sidesLeft: [0, 0, 0, 0] };
    row.all++; row.left++; if (side >= 0) { row.sides[side]++; row.sidesLeft[side]++; }
  }
  const ringCells = (n, o = 0) => { const c = []; for (let i = 0; i < n - 1; i++) c.push([i + o, o]); for (let i = 0; i < n - 1; i++) c.push([n - 1 + o, i + o]); for (let i = 0; i < n - 1; i++) c.push([n - 1 - i + o, n - 1 + o]); for (let i = 0; i < n - 1; i++) c.push([o, n - 1 - i + o]); return c; };
  function ring(p, r, n, o, ox, oy, oz, holes) {
    const c = ringCells(n, o);
    for (let i = 0; i < c.length; i += 2) {
      const a = c[(i + r % 2) % c.length], b = c[(i + 1 + r % 2) % c.length];
      if (holes?.(r, a[0], a[1]) || holes?.(r, b[0], b[1])) continue;
      put(p, r, [a, b], ox, oy, oz, Math.floor(((i + .5) % c.length) / (n - 1)) % 4);
    }
  }
  /** Square tower, n cells wide and h rows high, middle of its base at (cx, cz). Returns the part and the height of its floor. */
  function tower(name, cx, cz, n, h, { y0 = 0, parent, roof = 0, floor = false } = {}) {
    const p = part(name, parent, true), ox = cx - n * S / 2, oz = cz + n * S / 2; p.cx = cx; p.cz = cz;
    const mid = Math.floor(n / 2), slit = (r, x, z) => r > 5 && r < h - 3 && r % 9 >= 5 && r % 9 <= 7 && (z === 0 || z === n - 1) && (x === mid || (n > 13 && (x === mid - 4 || x === mid + 4)));
    for (let r = 0; r < h; r++) ring(p, r, n, 0, ox, y0, oz, slit);
    ring(p, h, n + 2, -1, ox, y0, oz); ring(p, h + 1, n + 2, -1, ox, y0, oz);
    if (floor) for (let z = 1; z < n - 1; z++) for (let x = 1; x < n - 1; x += 2) put(p, h - 1, x + 1 < n - 1 ? [[x, z], [x + 1, z]] : [[x, z]], ox, y0, oz);
    ringCells(n + 2, -1).forEach((c, i) => { if (Math.floor(i / 2) % 2 === 0) put(p, h + 2, [c], ox, y0, oz); });
    p.top = y0 + h * S;
    if (roof) roofOn(p, cx, p.top + S * .5, cz, n * S / 2 - .05, roof);
    return p;
  }
  function roofOn(under, cx, y0, cz, half, h) {
    const p = part(under.name + ' roof', under, true), slope = Math.hypot(half, h), rows = Math.round(slope / .5), tilt = Math.atan2(half, h); p.cx = cx; p.cz = cz; p.isRoof = true;
    for (let r = 0; r < rows; r++) for (let f = 0; f < 4; f++) {
      const k = (r + .5) / rows, wide = 2 * half * (1 - k) + .12, n = Math.max(1, Math.round(wide / .7)), a = f * Math.PI / 2;
      for (let i = 0; i < n; i++) {
        const u = ((i + .5) / n - .5) * wide, out = half * (1 - k) + .06, x = Math.cos(a) * u + Math.sin(a) * out, z = -Math.sin(a) * u + Math.cos(a) * out;
        // turn about y by a, after leaning back by tilt about x
        const cy = Math.cos(a / 2), sy = Math.sin(a / 2), ct = Math.cos(-tilt / 2), st = Math.sin(-tilt / 2);
        bricks.push({ x: cx + x, y: y0 + k * h, z: cz + z, w: wide / n - .02, h: slope / rows + .08, d: .16, q: [cy * st, sy * ct, -sy * st, cy * ct], kind: 1, part: p.id, row: r, side: -1, sup: [] });
        const row = p.rows[r] ??= { all: 0, left: 0, sides: [0, 0, 0, 0], sidesLeft: [0, 0, 0, 0] }; row.all++; row.left++;
      }
    }
    under.peak = y0 + h;
  }
  /** Wall two bricks thick from (x0, z0), n cells along x (or back along z), h rows high. */
  function wall(name, x0, z0, n, h, { alongZ = false, gate = 0, y0 = 0 } = {}) {
    const p = part(name, null, false), cell = (i, d) => alongZ ? [d, i] : [i, d];
    const open = (i, r) => { if (!gate) return false; const x = (i + .5 - n / 2) * S, y = (r + .5) * S; return Math.abs(x) < gate && y < gate * 1.15 + Math.sqrt(Math.max(0, gate * gate - x * x)); };
    for (let r = 0; r < h; r++) for (const d of [0, 1]) for (let i = r % 2 ? -1 : 0; i < n; i += 2) {
      const c = [i, i + 1].filter(v => v >= 0 && v < n && !open(v, r)).map(v => cell(v, d)); if (c.length) put(p, r, c, x0, y0, z0);
    }
    for (let i = 0; i < n; i++) if (Math.floor(i / 2) % 2 === 0) put(p, h, [cell(i, 0)], x0, y0, z0);
  }
  const aims = [], aim = (x, y, z, wide = 1.15) => { for (const o of [-wide, wide, 0]) aims.push([x + o, y + (o ? 0 : .8), z]); };
  const between = (x0, x1) => Math.round((x1 - x0) / S);

  if (size === 'small') {
    const X = 11.7, n = 10, hw = n * S / 2;
    tower('left tower', -X, -hw, n, 20, { roof: 4.3 }); tower('right tower', X, -hw, n, 20, { roof: 4.3 }); tower('keep', 0, -9, 14, 29, { roof: 4.8 });
    wall('front wall', -X + hw, -1.2, between(-X + hw, X - hw), 11, { gate: 1.8 });
    aim(-X, 2.4, 0); aim(X, 2.4, 0); aim(0, 7.6, -5.8);
  } else {
    const grand = size === 'grand', huge = size === 'huge' || grand, X = 18, n = 12, hw = n * S / 2, back = huge ? -38 : -25, h1 = 22;
    const two = (name, x, z, n1, hA, n2, hB, roof) => { const a = tower(name, x, z, n1, hA, { floor: true }); tower(name + ' upper level', x, z, n2, hB, { y0: a.top, parent: a, roof }); return a; };
    for (const sx of [-1, 1]) {
      two(sx < 0 ? 'left tower' : 'right tower', sx * X, -hw, n, h1, 8, 11, 4.2);
      two('back tower', sx * X, back, n, h1 + 4, 8, 11, 4.2);
      tower('gate tower', sx * 4.95, -hw + .9, 10, 24, { roof: 3.8 });
      wall('front wall', sx < 0 ? -X + hw : 7.2, -1.35, between(7.2, X - hw), 14);
      wall('side wall', sx * X - S, -2 * hw, between(back + hw, -2 * hw), 14, { alongZ: true });
    }
    wall('gate wall', -2.7, -1.35, 12, 17, { gate: 1.8 }); wall('back wall', -X + hw, back, between(-X + hw, X - hw), 14);
    // the keep: three levels, each standing on the floor of the one below
    const kz = -15.5, k1 = tower('keep', 0, kz, 26, 27, { floor: true }), k2 = tower('keep second level', 0, kz, 18, 15, { y0: k1.top, parent: k1, floor: true });
    tower('keep third level', 0, kz, 12, 13, { y0: k2.top, parent: k2, roof: 5.6 });
    for (const sx of [-1, 1]) tower('keep turret', sx * 8.6, kz + 3.5, 8, 34, { roof: 3.8 });
    if (huge) {
      for (const sx of [-1, 1]) { two('inner tower', sx * 11.5, -26, 12, 36, 8, 12, 4.4); tower('side tower', sx * 14.4, -20, 10, 26, { roof: 4 }); wall('inner wall', sx < 0 ? -15 : 5, -8.3, 22, 15); }
      const b = tower('great tower', 0, -30, 22, 50, { floor: true }); tower('great tower upper level', 0, -30, 14, 14, { y0: b.top, parent: b, roof: 6 });
    }
    if (grand) { // an outer wall with its own towers, in front of and around the huge castle
      const O = 36, F = 13, D = -44, g = 3.6;
      for (const sx of [-1, 1]) {
        two('outer corner', sx * O, F - 3.15, 14, 20, 10, 9, 5); two('outer corner', sx * O, D, 14, 20, 10, 9, 5); tower('outer tower', sx * 20, F - 2.25, 10, 19, { roof: 4 }); tower('outer side tower', sx * (O - 3.2), -16, 10, 20, { roof: 4 });
        tower('outer gate tower', sx * (g + 2.9), F - 2.25, 12, 23, { roof: 4.6 });
        const fit = (x0, x1) => Math.floor((x1 - x0) / S + .01), a = fit(g + 5.6, 20 - 2.25), b = fit(22.25, O - 3.15); wall('outer wall', sx < 0 ? -g - 5.6 - a * S : g + 5.6, F - 1.5, a, 12); wall('outer wall', sx < 0 ? -22.25 - b * S : 22.25, F - 1.5, b, 12);
        wall('outer side wall', sx * O - S, F - 6.3, fit(D + 3.15, F - 6.3), 12, { alongZ: true });
      }
      wall('outer gate', -3.6, F - 1.5, 16, 16, { gate: 2.1 });
      aims.length = 0; aim(-20, 2.6, F, 1.1); aim(36, 2.6, F, 1.3); aim(-X, 11, 0);
    } else {
    aim(-X, 2.4, 0); aim(X, 2.4, 0); aim(0, k1.top + 2.2, kz + 9 * S, 1.6); aim(-4.95, 3, .9); }
  }
  for (const b of bricks) b.base = b.row === 0 || !b.sup.length; // on the ground, on a floor, or over the gate
  const above = bricks.map(() => []); bricks.forEach((b, i) => { for (const s of b.sup) above[s].push(i); });
  if (scale !== 1) { for (const b of bricks) for (const k of 'xyzwhd') b[k] *= scale; for (const p of parts) { p.cx *= scale; p.cz *= scale; } for (const a of aims) for (const k of [0, 1, 2]) a[k] *= scale; }
  for (const p of parts) delete p.cells;
  return { bricks, parts, above, aims, standing: new Uint8Array(bricks.length).fill(1), by: parts.map(p => bricks.flatMap((b, i) => b.part === p.id ? [i] : [])) };
}

/** Takes bricks out near a point, then works out what can no longer stand. Returns { blasted, dropped, toppled: [{ part, list }] }. */
export function hitCastle(c, x, y, z, radius = 1.5) {
  const blasted = [], dropped = [], toppled = [], check = new Set();
  const take = i => { c.standing[i] = 0; const b = c.bricks[i], r = c.parts[b.part].rows[b.row]; r.left--; if (b.side >= 0) r.sidesLeft[b.side]--; check.add(b.part); };
  const fallFrom = list => { const todo = [...list]; while (todo.length) for (const j of c.above[todo.pop()]) if (c.standing[j] && !c.bricks[j].base && !c.bricks[j].sup.some(s => c.standing[s])) { take(j); dropped.push(j); todo.push(j); } };
  c.bricks.forEach((b, i) => { if (c.standing[i] && (b.x - x) ** 2 + (b.y - y) ** 2 + (b.z - z) ** 2 < radius * radius) { take(i); blasted.push(i); } });
  fallFrom(blasted);
  const topple = (p, from) => { const list = c.by[p.id].filter(i => c.standing[i] && c.bricks[i].row > from); for (const i of list) { c.standing[i] = 0; const b = c.bricks[i], r = p.rows[b.row]; r.left--; if (b.side >= 0) r.sidesLeft[b.side]--; } if (list.length) toppled.push({ part: p, from, list }); for (const k of p.kids) topple(k, -1); };
  // A tower goes when one row has lost over 30% of its bricks, or over 70% of one side.
  for (const id of check) { const p = c.parts[id]; if (!p.tower) continue; const r = p.rows.findIndex(r => r.left < r.all * .7 || r.sides.some((n, s) => n > 2 && r.sidesLeft[s] < n * .3)); if (r >= 0) topple(p, r); }
  return { blasted, dropped, toppled };
}
