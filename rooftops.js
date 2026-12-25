// What stands on New York roofs: water tanks, stair and elevator bulkheads, chimneys, cooling towers, air conditioners.
// Which roofs get them follows the building's age, height and use. The exact spot is a guess, so sunlight and view sums leave them out.
const WOOD = 18, METAL = 11, SEAM = 8, BRICK = 6, CONC = 5, DARK = 7;
const CEDAR = [0x77675a, 0x6a5a4c, 0x857564, 0x5c5046, 0x7d6b58, 0x94826c], GREY = [0xa9acab, 0x9a9c9a, 0xb9bbb8, 0x8b8e8d];
const calm = c => { const r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255, l = (r * .3 + g * .6 + b * .1) * .38; return (r * .57 + l | 0) << 16 | (g * .57 + l | 0) << 8 | (b * .57 + l | 0); }; // weathered: less color, a little darker
const area = R => { let a = 0; for (let i = 0, j = R.length - 1; i < R.length; j = i++) a += R[j][0] * R[i][1] - R[i][0] * R[j][1]; return Math.abs(a / 2); };
// Distance from a point to the edge of a ring, positive inside.
function inset(R, x, y) {
  let d = 1e9, c = false;
  for (let i = 0, j = R.length - 1; i < R.length; j = i++) {
    const ax = R[j][0], ay = R[j][1], dx = R[i][0] - ax, dy = R[i][1] - ay, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    d = Math.min(d, Math.hypot(ax + dx * u - x, ay + dy * u - y)); if (R[i][1] > y !== ay > y && x < (ax - R[i][0]) * (y - R[i][1]) / (ay - R[i][1]) + R[i][0]) c = !c;
  }
  return c ? d : -d;
}
const room = (parts, q, x, y) => { let d = inset(q.rings[0], x, y); for (let i = 1; i < q.rings.length && d > 0; i++) d = Math.min(d, -inset(q.rings[i], x, y)); for (const p of parts) if (d > 0 && p !== q && (p.s ? p.top : p.zt) > q.zt + .3) d = Math.min(d, -inset(p.rings[0], x, y)); return d; };

// Items for one building: [kind, x, y, z, angle, width, depth, height, color, near only]
export function planRoof(parts, rec, seed) {
  const out = [], st = rec[9], yr = rec[4] || 1920, fl = rec[5] || 0, H = rec[7] / 10, cl = String(rec[3] || '');
  let s = (rec[0] || seed * 7919 + 13) >>> 0; const rnd = () => { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d); s = Math.imul(s ^ s >>> 12, 0x297a2d39); s = (s ^ s >>> 15) >>> 0; return s / 4294967296; }, pick = a => a[rnd() * a.length | 0];
  for (const p of parts) if (p.s) { p.top = -1e9; for (const v of p.rings[0]) p.top = Math.max(p.top, v[2]); }
  const flat = parts.filter(p => !p.s && p.zt > rec[8] / 10 + 5).map(p => (p.a = area(p.rings[0]), p)).filter(p => p.a > 34).sort((a, b) => b.zt - a.zt); if (!flat.length) return out;
  const taken = [], spot = (q, r, tries = 14) => { // somewhere on this roof with r metres of free space around it
    const R = q.rings[0]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const v of R) { x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); y0 = Math.min(y0, v[1]); y1 = Math.max(y1, v[1]); }
    let best = null, bd = r; for (let i = 0; i < tries; i++) { const x = x0 + (x1 - x0) * rnd(), y = y0 + (y1 - y0) * rnd(); if (taken.some(t => Math.hypot(t[0] - x, t[1] - y) < t[2] + r)) continue; const d = Math.min(room(parts, q, x, y), r * 2.6); if (d > bd) { bd = d; best = [x, y]; if (d >= r * 2.2) break; } }
    if (best) taken.push([...best, r]); return best;
  };
  const main = flat.reduce((a, b) => b.a > a.a * 1.3 ? b : a), top = flat[0]; let ang = 0, L = 0; main.rings[0].forEach((a, i, R) => { const c = R[(i + 1) % R.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l > L) { L = l; ang = Math.atan2(c[1] - a[1], c[0] - a[0]); } });
  const wall = st < 2 || st === 4 || st === 8 ? [BRICK, calm(rec[10])] : [CONC, 0xb5afa4], house = /^[ABCS]/.test(cl) && fl <= 6;
  const old = yr < 1985 && st < 5 || st === 8 || st === 9 && yr < 1960;
  // bulkhead first: the stair comes out somewhere on nearly every flat roof
  if (parts.length < 3 && main.a > 75 && (!house || rnd() < .75)) { const w = house ? 2.3 : 3.2 + rnd() * 2.4, d = house ? 3.6 : 4 + rnd() * 3, p = spot(main, Math.max(w, d) * .5); if (p) out.push([wall[0], ...p, main.zt, ang, w, d, house ? 2.4 : 2.8 + rnd() * 1.4, wall[1], H < 21]); }
  if (old && (fl >= 7 || H > 23) && H < 150 && rnd() < (yr < 1950 ? .86 : .5)) {
    const n = main.a > 1500 ? 2 : 1; for (let i = 0; i < n; i++) { const r = 1.55 + rnd() * .65, q = top.a > 45 && rnd() < .7 ? top : main, p = spot(q, r + .5, 20) || spot(main, r + .5); if (p) out.push([WOOD, ...p, (p.q || q).zt, ang, r, 2.2 + rnd() * 2.6, 3.3 + rnd() * 1.1, pick(CEDAR), false]); }
  }
  if (!house && (st > 3 && st < 9 || /^[OHKLIJPW]/.test(cl)) && main.a > 260) { const n = Math.min(4, 1 + main.a / 700 | 0), q = main; for (let i = 0; i < n; i++) { const w = 2.6 + rnd() * 2, d = 3 + rnd() * 4, p = spot(q, Math.max(w, d) * .55); if (p) out.push([SEAM, ...p, q.zt, ang, w, d, 2.2 + rnd() * 1.6, pick(GREY), H < 30]); } }
  if (house && yr < 1945) { // chimneys along the party walls
    const R = main.rings[0], E = R.map((a, i) => { const c = R[(i + 1) % R.length]; return [a, c, Math.hypot(c[0] - a[0], c[1] - a[1])]; }).sort((a, b) => b[2] - a[2]).slice(0, 2);
    for (const [a, c, l] of E) if (l > 7) for (let i = 0; i < (l > 15 ? 2 : 1); i++) { const u = (i + .3 + rnd() * .4) / (l > 15 ? 2 : 1), tx = (c[0] - a[0]) / l, ty = (c[1] - a[1]) / l, x = a[0] + tx * l * u - ty * .55, y = a[1] + ty * l * u + tx * .55; if (rnd() < .75 && room(parts, main, x, y) > .3) out.push([BRICK, x, y, main.zt, Math.atan2(ty, tx), 1 + rnd() * .7, .62, 1 + rnd() * .9, rnd() < .6 ? 0x7d5244 : calm(rec[10]), true]); }
  }
  if (!house || yr > 1950 || rnd() < .35) { const p = main.a > 110 && spot(main, 2.2, 8); if (p) { const n = 2 + rnd() * 3 | 0, C = Math.cos(ang), S = Math.sin(ang); for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 1.35; out.push([METAL, p[0] + C * o, p[1] + S * o, main.zt, ang, .95, .85, .95 + rnd() * .3, pick(GREY), true]); } } }
  return out;
}

function prism(B, b, id, col, P, z0, z1, k = 1, cap = 1) { // ring P from z0 to z1, scaled by k at the top
  let cx = 0, cy = 0; for (const p of P) { cx += p[0]; cy += p[1]; } cx /= P.length; cy /= P.length; const u = -(100 + id), T = P.map(p => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k]), h = z1 - z0;
  for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length, a = P[i], c = P[j], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, sl = k < 1 ? Math.hypot(a[0] - cx, a[1] - cy) * (1 - k) / h : 0, m = Math.hypot(1, sl), nx = dy / l / m, ny = -dx / l / m, nz = sl / m;
    const q = B.v(a[0], a[1], z0, nx, ny, nz, u, col, b); B.v(c[0], c[1], z0, nx, ny, nz, u, col, b); if (k < .02) { B.v(cx, cy, z1, nx, ny, nz, u, col, b); B.i.push(q, q + 1, q + 2); } else { B.v(T[j][0], T[j][1], z1, nx, ny, nz, u, col, b); B.v(T[i][0], T[i][1], z1, nx, ny, nz, u, col, b); B.i.push(q, q + 1, q + 2, q, q + 2, q + 3); } }
  if (cap && k > .02) { const q = B.c; for (const p of T) B.v(p[0], p[1], z1, 0, 0, 1, u, col, b); for (let i = 1; i + 1 < T.length; i++) B.i.push(q, q + i, q + i + 1); }
}
const ngon = (x, y, r, n, a = 0) => Array.from({ length: n }, (_, i) => [x + Math.cos(a + i / n * 6.28318) * r, y + Math.sin(a + i / n * 6.28318) * r]);
const quad = (x, y, w, d, a) => { const C = Math.cos(a), S = Math.sin(a); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [x + C * u * w / 2 - S * v * d / 2, y + S * u * w / 2 + C * v * d / 2]); };

export function putRoof(B, b, items, far, lip = 0) {
  for (const [k, x, y, z0, a, w, d, h, col, near] of items) {
    const z = z0 - lip;
    if (far && near) continue;
    if (k === WOOD) { // w radius, d leg height, h barrel height
      const n = far ? 8 : 14, C = Math.cos(a), S = Math.sin(a), e = w * .68, lw = far ? .3 : .2;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) prism(B, b, DARK, 0x3a3d3f, quad(x + (C * u - S * v) * e, y + (S * u + C * v) * e, lw, lw, a), z, z + d - .1, 1, 0);
      if (!far) { prism(B, b, DARK, 0x3a3d3f, quad(x, y, w * 1.75, .22, a), z + d * .45, z + d * .45 + .16); prism(B, b, DARK, 0x3a3d3f, quad(x, y, .22, w * 1.75, a), z + d * .45, z + d * .45 + .16); prism(B, b, DARK, 0x44474a, quad(x, y, w * 1.9, w * 1.9, a), z + d - .22, z + d); }
      prism(B, b, WOOD, col, ngon(x, y, w, n, a), z + d, z + d + h, .97, 0); prism(B, b, WOOD, 0x4c4640, ngon(x, y, w * 1.09, n, a), z + d + h - .04, z + d + h + w * .52, .01, 0);
    } else {
      prism(B, b, k, col, quad(x, y, w, d, a), z, z + h);
      if (!far && k === SEAM) { const r = Math.min(w, d) * .36, m = d > w * 1.5 ? 2 : 1, C = Math.cos(a), S = Math.sin(a); for (let i = 0; i < m; i++) { const o = m > 1 ? (i - .5) * d * .48 : 0; prism(B, b, METAL, 0x6d7071, ngon(x - S * o, y + C * o, r, 10), z + h, z + h + .32); prism(B, b, DARK, 0x1c1e1f, ngon(x - S * o, y + C * o, r * .86, 10), z + h + .3, z + h + .335); } }
    }
  }
}
