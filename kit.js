// Small solid-modelling kit used by monuments.js. Runs inside the tile worker and writes into the tile's building mesh.
// Local frame of a landmark: x along its long street axis, y to the left, z up from the building's base. Metres.
import earcut from './lib/earcut.js';

export const M = { stone: 0, steel: 1, copper: 2, gold: 3, glass: 4, concrete: 5, brick: 6, bronze: 7, slate: 8, lamp: 9, rock: 10, white: 11, dark: 12, mirror: 13, ashlar: 14, crown: 16, rose: 17 };
const TAU = Math.PI * 2;

export class Kit {
  constructor(B, b, ox, oy, e, deg, far) {
    const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    this.B = B; this.b = b; this.far = far; this.o = [ox, oy, e, c, s];
    this.m = [c, -s, 0, ox, s, c, 0, oy, 0, 0, 1, e];
  }
  inv(x, y) { const [ox, oy, , c, s] = this.o, a = x - ox, b = y - oy; return [a * c + b * s, -a * s + b * c]; }   // tile metres -> local
  dir(x, y) { const c = this.o[3], s = this.o[4]; return [x * c + y * s, -x * s + y * c]; }
  world(x, y) { const m = this.m; return [m[0] * x + m[1] * y + m[3], m[4] * x + m[5] * y + m[7]]; }
  mul(n) { const m = this.m, o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o.push(m[r * 4] * n[c] + m[r * 4 + 1] * n[4 + c] + m[r * 4 + 2] * n[8 + c] + (c === 3 ? m[r * 4 + 3] : 0)); return o; }
  // Work in a frame moved to x, y, z and turned by `deg` (0 faces -y, 90 faces +x, 180 faces +y, -90 faces -x).
  at(x, y, z, deg, f, k = 1, pitch = 0, roll = 0) {
    const q = this.m, a = (deg || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); this.m = this.mul([c * k, -s * k, 0, x, s * k, c * k, 0, y, 0, 0, k, z]);
    if (pitch) { const p = pitch * Math.PI / 180, u = Math.cos(p), v = Math.sin(p); this.m = this.mul([1, 0, 0, 0, 0, u, -v, 0, 0, v, u, 0]); }
    if (roll) { const p = roll * Math.PI / 180, u = Math.cos(p), v = Math.sin(p); this.m = this.mul([u, 0, v, 0, 0, 1, 0, 0, -v, 0, u, 0]); }
    f(this); this.m = q;
  }
  p(x, y, z, a, b, c, u, l) {
    const m = this.m; let i = m[0] * a + m[1] * b + m[2] * c, j = m[4] * a + m[5] * b + m[6] * c, k = m[8] * a + m[9] * b + m[10] * c; const L = Math.hypot(i, j, k) || 1; i /= L; j /= L; k /= L;
    return this.B.v(m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11], i, j, k, u, l, this.b);
  }
  // Flat polygon, counter-clockwise seen from outside. `ao` darkens corners (0..1).
  face(P, mat, col, ao = 0) {
    let nx = 0, ny = 0, nz = 0; for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length]; nx += (a[1] - c[1]) * (a[2] + c[2]); ny += (a[2] - c[2]) * (a[0] + c[0]); nz += (a[0] - c[0]) * (a[1] + c[1]); }
    const u = -(100 + mat) - ao * .4, k = this.B.c; for (const a of P) this.p(a[0], a[1], a[2], nx, ny, nz, u, col); for (let i = 1; i + 1 < P.length; i++) this.B.i.push(k, k + i, k + i + 1);
  }
  // Flat polygon with holes in the plane z = const (or any plane through `f`), used for caps and pierced walls.
  sheet(R, H, f, mat, col, flip) {
    const v = [], ho = []; for (const p of R) v.push(p[0], p[1]); for (const h of H) { ho.push(v.length / 2); for (const p of h) v.push(p[0], p[1]); }
    const t = earcut(v, ho), P = []; for (let i = 0; i < v.length; i += 2) P.push(f(v[i], v[i + 1]));
    const A = f(0, 0), X = f(1, 0), Y = f(0, 1), a = X.map((q, i) => q - A[i]), b = Y.map((q, i) => q - A[i]), s = flip ? -1 : 1, n = [s * (a[1] * b[2] - a[2] * b[1]), s * (a[2] * b[0] - a[0] * b[2]), s * (a[0] * b[1] - a[1] * b[0])], k = this.B.c, u = -(100 + mat);
    for (const p of P) this.p(p[0], p[1], p[2], ...n, u, col);
    for (let i = 0; i < t.length; i += 3) { const [q, w, e] = [t[i], t[i + 1], t[i + 2]], cr = (v[w * 2] - v[q * 2]) * (v[e * 2 + 1] - v[q * 2 + 1]) - (v[w * 2 + 1] - v[q * 2 + 1]) * (v[e * 2] - v[q * 2]); cr > 0 !== !!flip ? this.B.i.push(k + q, k + w, k + e) : this.B.i.push(k + q, k + e, k + w); }
  }
  // Surface through rows of 3D points, rows going up, columns counter-clockwise from above.
  grid(R, mat, col, o = {}) {
    const n = R[0].length, m = R.length, cl = o.closed !== false, N = R.map(r => r.map(() => [0, 0, 0])), w = cl ? n : n - 1, u = -(100 + mat);
    const cr = (a, b, c) => { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], i = c[0] - a[0], j = c[1] - a[1], k = c[2] - a[2]; return [y * k - z * j, z * i - x * k, x * j - y * i]; };
    if (o.smooth === false) { for (let r = 0; r + 1 < m; r++) for (let c = 0; c < w; c++) { const d = (c + 1) % n, a = R[r][c], b = R[r][d], e = R[r + 1][d], f = R[r + 1][c]; const flat = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < .001 ? [a, e, f] : Math.hypot(e[0] - f[0], e[1] - f[1], e[2] - f[2]) < .001 ? [a, b, e] : [a, b, e, f]; this.face(flat, mat, col); } }
    else {
      for (let r = 0; r + 1 < m; r++) for (let c = 0; c < w; c++) { const d = (c + 1) % n, a = R[r][c], b = R[r][d], e = R[r + 1][d], f = R[r + 1][c], q = cr(a, b, e), g = cr(a, e, f); for (const [t, s] of [[N[r][c], q], [N[r][d], q], [N[r + 1][d], q], [N[r][c], g], [N[r + 1][d], g], [N[r + 1][c], g]]) for (let i = 0; i < 3; i++) t[i] += s[i]; }
      const k = this.B.c; R.forEach((r, i) => r.forEach((p, j) => this.p(p[0], p[1], p[2], ...N[i][j], u - (o.ao ? o.ao(i, j) * .4 : 0), col)));
      for (let r = 0; r + 1 < m; r++) for (let c = 0; c < w; c++) { const d = (c + 1) % n, a = k + r * n + c, b = k + r * n + d; this.B.i.push(a, b, b + n, a, b + n, a + n); }
    }
    if (o.top) this.face(R[m - 1], o.topMat ?? mat, o.topCol ?? col); if (o.bottom) this.face([...R[0]].reverse(), mat, col);
  }
  // Turned shape. profile [[radius, z], ...] from bottom to top; crisp along the profile unless `soft`.
  lathe(x, y, P, n, mat, col, o = {}) {
    n = this.far ? Math.max(6, Math.round(n * .5)) : n; const ring = q => Array.from({ length: n }, (_, i) => { const a = (i + (o.off || 0)) / n * TAU; return [x + Math.cos(a) * q[0], y + Math.sin(a) * q[0] * (o.sy || 1), q[1]]; });
    if (o.soft) this.grid(P.map(ring), mat, col, { smooth: o.flat ? false : true }); else for (let i = 0; i + 1 < P.length; i++) { if (Math.hypot(P[i][0] - P[i + 1][0], P[i][1] - P[i + 1][1]) < 1e-3) continue; this.grid([ring(P[i]), ring(P[i + 1])], mat, col, { smooth: !o.flat }); }
    const e = P[P.length - 1]; if (e[0] > .02 && !o.open) this.face(ring(e), o.topMat ?? mat, o.topCol ?? col);
  }
  box(x0, x1, y0, y1, z0, z1, mat, col, bot) {
    const a = [x0, y0], b = [x1, y0], c = [x1, y1], d = [x0, y1]; for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]]) this.face([[...p, z0], [...q, z0], [...q, z1], [...p, z1]], mat, col);
    this.face([[...a, z1], [...b, z1], [...c, z1], [...d, z1]], mat, col); if (bot) this.face([[...d, z0], [...c, z0], [...b, z0], [...a, z0]], mat, col);
  }
  prism(P, z0, z1, mat, col, o = {}) { // P counter-clockwise from above
    const n = P.length; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; this.face([[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]], mat, col); }
    if (o.top !== false) this.sheet(P, o.holes || [], (x, y) => [x, y, z1], o.topMat ?? mat, o.topCol ?? col); if (o.bottom) this.sheet(P, o.holes || [], (x, y) => [x, y, z0], mat, col, true);
  }
  // Solid seen from the front (x right, z up), pushed back from y0 to y1.
  slab(P, y0, y1, mat, col, o = {}) {
    this.sheet(P, o.holes || [], (x, z) => [x, y0, z], mat, col); if (o.back) this.sheet(P, o.holes || [], (x, z) => [x, y1, z], mat, col, true);
    if (o.rim !== false) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; this.face([[b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]]], mat, col); }
    for (const h of o.holes || []) for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length]; this.face([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], mat, col, .25); }
  }
  // Moulding that runs around a closed outline. prof [[out, up], ...] from the wall underside to the wall top.
  band(P, z, prof, mat, col, open) {
    const n = P.length, off = P.map((p, i) => { const a = P[(i - 1 + n) % n], b = P[(i + 1) % n], f = (u, v) => { const L = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [(v[1] - u[1]) / L, -(v[0] - u[0]) / L]; }; let A = f(a, p), C = f(p, b); if (open && i === 0) A = C; if (open && i === n - 1) C = A; const k = 1 + A[0] * C[0] + A[1] * C[1]; return k < .15 ? A : [(A[0] + C[0]) / k, (A[1] + C[1]) / k]; });
    for (let i = 0; i < (open ? n - 1 : n); i++) { const j = (i + 1) % n; for (let q = 0; q + 1 < prof.length; q++) { const [a, u] = prof[q], [b, v] = prof[q + 1], w = (k, o, h) => [P[k][0] + off[k][0] * o, P[k][1] + off[k][1] * o, z + h]; this.face([w(i, a, u), w(j, a, u), w(j, b, v), w(i, b, v)], mat, col); } }
  }
  // Wall with the shader's window grid. Runs along open or closed polylines, windows continue round bends.
  walls(P, z0, z1, o = {}) {
    const v = o.v || 0, n = P.length, S = []; let L = 0; for (let i = 0; i < (o.open ? n - 1 : n); i++) { const a = P[i], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); S.push([a, b, L, l]); L += l; }
    for (const [a, b, u, l] of S) { if (l < .01) continue; const T = o.wrap ? L : l, s = o.wrap ? u : 0, f = -(T + 2e4 * v), nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, k = this.p(a[0], a[1], z0, nx, ny, 0, s, f); this.p(b[0], b[1], z0, nx, ny, 0, s + l, f); this.p(b[0], b[1], z1, nx, ny, 0, s + l, f); this.p(a[0], a[1], z1, nx, ny, 0, s, f); this.B.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    if (o.top) { const k = this.B.c, f = []; for (const p of P) { this.p(p[0], p[1], z1, 0, 0, 1, -1, 0); f.push(p[0], p[1]); } const t = earcut(f); for (let i = 0; i < t.length; i += 3) this.B.i.push(k + t[i], k + t[i + 2], k + t[i + 1]); if (t.length) { const [a, b, c] = t, cr = (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]); if (cr > 0) { const N = this.B.i.length; for (let i = N - t.length; i < N; i += 3) { const x = this.B.i[i + 1]; this.B.i[i + 1] = this.B.i[i + 2]; this.B.i[i + 2] = x; } } } }
  }
  // Same window grid on a flat upright polygon, seen from the front (x right, z up).
  wallShape(P, y, o = {}) {
    const f = [], xs = P.map(p => p[0]), x0 = o.x0 ?? Math.min(...xs), L = (o.x1 ?? Math.max(...xs)) - x0, k = this.B.c; for (const p of P) { f.push(p[0], p[1]); this.p(p[0], y, p[1], 0, -1, 0, p[0] - x0, -(L + 2e4 * (o.v || 0))); }
    const t = earcut(f); for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [t[i], t[i + 1], t[i + 2]], cr = (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]); cr > 0 ? this.B.i.push(k + a, k + b, k + c) : this.B.i.push(k + a, k + c, k + b); }
  }
  // Round bar between two points.
  rod(a, b, r, mat, col, n = 6, r2 = r) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1, w = d.map(q => q / L), h = Math.abs(w[2]) > .9 ? [1, 0, 0] : [0, 0, 1], u = [h[1] * w[2] - h[2] * w[1], h[2] * w[0] - h[0] * w[2], h[0] * w[1] - h[1] * w[0]], l = Math.hypot(...u); u.forEach((q, i) => u[i] = q / l); const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
    const R = (p, r) => Array.from({ length: n }, (_, i) => { const t = i / n * TAU, c = Math.cos(t) * r, s = Math.sin(t) * r; return [p[0] + u[0] * c + v[0] * s, p[1] + u[1] * c + v[1] * s, p[2] + u[2] * c + v[2] * s]; }); this.grid([R(a, r), R(b, r2)], mat, col); if (r2 > .02) this.face(R(b, r2), mat, col);
  }
  ball(x, y, z, r, mat, col, n = 10, sy = 1, sz = 1) { const P = []; const m = Math.max(4, n >> 1); for (let i = 0; i <= m; i++) { const a = -Math.PI / 2 + Math.PI * i / m; P.push([Math.max(.001, Math.cos(a) * r), z + Math.sin(a) * r * sz]); } this.lathe(x, y, P, n, mat, col, { soft: 1, open: 1, sy }); }
  // Classical column standing on z. kind: 'd' Doric, 'i' Ionic, 'c' Corinthian.
  column(x, y, z, h, r, kind, mat, col) {
    const n = this.far ? 7 : 14, cap = kind === 'c' ? r * 2.3 : r * 1.05, base = kind === 'd' ? 0 : r * .9, t = r * .84, P = [];
    if (base) { this.box(x - r * 1.4, x + r * 1.4, y - r * 1.4, y + r * 1.4, z, z + base * .4, mat, col); P.push([r * 1.32, z + base * .4], [r * 1.32, z + base * .65], [r * 1.1, z + base * .75], [r * 1.18, z + base]); }
    P.push([r, z + base], [t, z + h - cap]); if (kind === 'c') P.push([t * 1.08, z + h - cap], [t * 1.02, z + h - cap * .9], [t * 1.2, z + h - cap * .55], [t * 1.15, z + h - cap * .5], [t * 1.65, z + h - r * .3]); else P.push([t * 1.1, z + h - cap * .9], [t * 1.1, z + h - cap * .75], [r * 1.4, z + h - cap * .38]);
    this.lathe(x, y, P, n, mat, col, { open: 1 }); const a = kind === 'c' ? r * 1.45 : r * 1.42; this.box(x - a, x + a, y - a, y + a, z + h - (kind === 'c' ? r * .3 : cap * .38), z + h, mat, col, 1);
    if (kind === 'i' && !this.far) for (const s of [-1, 1]) this.rod([x + s * r * 1.18, y - r * 1.25, z + h - cap * .62], [x + s * r * 1.18, y + r * 1.25, z + h - cap * .62], r * .42, mat, col, 8);
  }
  // Triangular gable end on a temple front: x from -w/2 to w/2, faces -y.
  pediment(w, h, d, z, mat, col, inner = col) {
    const W = w / 2, t = Math.min(.9, h * .2); this.slab([[-W + t * 2.2, z], [W - t * 2.2, z], [0, z + h - t * 1.2]], .55, d, mat, inner, { rim: false });
    for (const s of [-1, 1]) { const a = [s * W, z], b = [0, z + h], P = s < 0 ? [[-W, z], [-W + t * 2.6, z], [0, z + h - t * 1.15], [0, z + h]] : [[W - t * 2.6, z], [W, z], [0, z + h], [0, z + h - t * 1.15]]; this.slab(P, -.25, d, mat, col); }
  }
  steps(w, z, n, run, y, mat, col, side = 0) { for (let i = 0; i < n; i++) { const h = z * (n - i) / n; this.box(-w / 2 - side * i, w / 2 + side * i, y - run * (i + 1), y - run * i + .01, h - z / n - (i === n - 1 ? .5 : 0), h, mat, col); { const X = w / 2 + side * i, Y = y - run * (i + 1) - .012, d = ((col >> 16) * .66 << 16) | (((col >> 8) & 255) * .66 << 8) | ((col & 255) * .66); this.face([[-X, Y, h - z / n], [X, Y, h - z / n], [X, Y, h - .035], [-X, Y, h - .035]], mat, d); } if (side) for (const s of [-1, 1]) this.box(s < 0 ? -w / 2 - side * (i + 1) : w / 2 + side * i, s < 0 ? -w / 2 - side * i : w / 2 + side * (i + 1), y - run * (i + 1), y + 2, h - z / n - .5, h, mat, col); } }
  // Letters built from strokes, facing -y. Returns nothing; h is cap height, t stroke thickness.
  text(s, h, t, mat, col, o = {}) {
    const adv = h * .82 * (o.track || 1), w = [...s].reduce((a, c) => a + (c === ' ' ? .6 : c === 'I' ? .5 : 1) * adv, 0); let x = o.left ? 0 : -w / 2; const d = o.d || t;
    for (const c of s) { const a = (c === ' ' ? .6 : c === 'I' ? .5 : 1) * adv, G = GL[c]; if (G) for (const l of G) for (let i = 0; i + 1 < l.length; i++) { const p = l[i], q = l[i + 1], x0 = x + a / 2 + (p[0] - .5) * h * .62, z0 = p[1] * h, x1 = x + a / 2 + (q[0] - .5) * h * .62, z1 = q[1] * h, L = Math.hypot(x1 - x0, z1 - z0) || 1, u = (x1 - x0) / L * t / 2, v = (z1 - z0) / L * t / 2, P = [[x0 - u + v, z0 - v - u], [x1 + u + v, z1 + v - u], [x1 + u - v, z1 + v + u], [x0 - u - v, z0 - v + u]]; this.slab(P, -d, 0, mat, col); } x += a; }
  }
  textAlong(P, z, s, h, t, mat, col) {
    const D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const T = D[D.length - 1], n = s.length;
    for (let j = 0; j < n; j++) { if (s[j] === ' ') continue; const d = (j + .5) / n * T; let i = 1; while (i < P.length - 1 && D[i] < d) i++; const a = P[i - 1], b = P[i], u = (d - D[i - 1]) / (D[i] - D[i - 1] || 1); this.at(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, z, Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, () => this.text(s[j], h, t, mat, col, { d: t * .6 })); }
  }
  // Standing robed figure about `h` tall, for attics and niches. Simple on purpose: read from the street.
  figure(x, y, z, h, mat, col, o = {}) {
    this.at(x, y, z, o.rot || 0, () => { const k = h / 8, n = this.far ? 6 : 10; this.lathe(0, 0, [[1.25 * k, 0], [1.1 * k, 1.5 * k], [1.0 * k, 3.4 * k], [.85 * k, 4.6 * k], [1.15 * k, 6.0 * k], [.95 * k, 6.6 * k], [.35 * k, 6.95 * k]], n, mat, col, { soft: 1, sy: .72 }); this.ball(0, 0, 7.45 * k, .52 * k, mat, col, 8); if (!this.far) for (const s of [-1, 1]) this.rod([s * 1.05 * k, 0, 6.3 * k], [s * 1.25 * k, -.5 * k, 4.2 * k], .3 * k, mat, col, 6); });
  }
}
const O = (x0, z0, x1, z1) => { const r = .28, P = []; for (const [cx, cz, a0] of [[x1 - r, z0 + r * .8, -90], [x1 - r, z1 - r * .8, 0], [x0 + r, z1 - r * .8, 90], [x0 + r, z0 + r * .8, 180]]) for (let i = 0; i <= 3; i++) { const a = (a0 + i * 30) * Math.PI / 180; P.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r * .8]); } return [...P, P[0]]; };
const GL = { A: [[[0, 0], [.5, 1], [1, 0]], [[.2, .36], [.8, .36]]], B: [[[0, 0], [0, 1], [.7, 1], [.9, .85], [.9, .65], [.7, .52], [0, .52]], [[.7, .52], [1, .36], [1, .16], [.75, 0], [0, 0]]], C: [[[1, .8], [.75, 1], [.25, 1], [0, .75], [0, .25], [.25, 0], [.75, 0], [1, .2]]], D: [[[0, 0], [0, 1], [.6, 1], [1, .7], [1, .3], [.6, 0], [0, 0]]], E: [[[1, 0], [0, 0], [0, 1], [1, 1]], [[0, .52], [.8, .52]]], F: [[[0, 0], [0, 1], [1, 1]], [[0, .52], [.8, .52]]], G: [[[1, .8], [.75, 1], [.25, 1], [0, .75], [0, .25], [.25, 0], [.75, 0], [1, .2], [1, .45], [.6, .45]]], H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, .52], [1, .52]]], I: [[[.5, 0], [.5, 1]]], J: [[[1, 1], [1, .25], [.75, 0], [.25, 0], [0, .2]]], K: [[[0, 0], [0, 1]], [[1, 1], [0, .42]], [[.32, .6], [1, 0]]], L: [[[0, 1], [0, 0], [1, 0]]], M: [[[0, 0], [0, 1], [.5, .3], [1, 1], [1, 0]]], N: [[[0, 0], [0, 1], [1, 0], [1, 1]]], O: [O(0, 0, 1, 1)], P: [[[0, 0], [0, 1], [.75, 1], [1, .85], [1, .6], [.75, .45], [0, .45]]], Q: [O(0, 0, 1, 1), [[.6, .3], [1, 0]]], R: [[[0, 0], [0, 1], [.75, 1], [1, .85], [1, .62], [.75, .48], [0, .48]], [[.5, .48], [1, 0]]], S: [[[1, .82], [.75, 1], [.25, 1], [0, .82], [0, .65], [.25, .53], [.75, .47], [1, .35], [1, .18], [.75, 0], [.25, 0], [0, .18]]], T: [[[.5, 0], [.5, 1]], [[0, 1], [1, 1]]], U: [[[0, 1], [0, .25], [.25, 0], [.75, 0], [1, .25], [1, 1]]], V: [[[0, 1], [.5, 0], [1, 1]]], W: [[[0, 1], [.25, 0], [.5, .7], [.75, 0], [1, 1]]], X: [[[0, 0], [1, 1]], [[0, 1], [1, 0]]], Y: [[[0, 1], [.5, .5], [1, 1]], [[.5, .5], [.5, 0]]], Z: [[[0, 1], [1, 1], [0, 0], [1, 0]]], e: [[[0, .35], [.9, .35], [.85, .6], [.5, .7], [.1, .58], [0, .35], [.1, .1], [.5, 0], [.9, .1]]], t: [[[.4, .95], [.4, .15], [.6, 0], [.85, .03]], [[.1, .68], [.8, .68]]], i: [[[.5, 0], [.5, .68]], [[.5, .88], [.5, .95]]], f: [[[.4, 0], [.4, .8], [.6, 1], [.85, .97]], [[.1, .66], [.8, .66]]] };

// Opening outlines for walls: x from a to b, sill z0, springing z1. kind 'r' round, 'p' pointed, 'f' flat.
export function opening(a, b, z0, z1, kind = 'r', n = 10) {
  const w = (b - a) / 2, c = (a + b) / 2, P = [[a, z0], [b, z0], [b, z1]]; if (kind === 'f') return [...P, [a, z1]];
  if (kind === 'r') for (let i = 1; i < n; i++) { const t = Math.PI * i / n; P.push([c + Math.cos(t) * w, z1 + Math.sin(t) * w]); }
  else { const R = w * 2.2, k = R - w, h = Math.acos(k / R); for (let i = 1; i <= n / 2; i++) { const t = h * i / (n / 2); P.push([c - k + Math.cos(t) * R, z1 + Math.sin(t) * R]); } for (let i = n / 2 - 1; i > 0; i--) { const t = h * i / (n / 2); P.push([c + k - Math.cos(t) * R, z1 + Math.sin(t) * R]); } }
  P.push([a, z1]); return P;
}
export const circle = (r, n, x = 0, y = 0, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * TAU; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
export const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
