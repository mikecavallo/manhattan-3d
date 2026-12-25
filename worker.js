// Tile worker: downloads data blocks, turns city records into meshes, and paints ground textures.
import earcut from './lib/earcut.js';
import { lmOf, fixUp } from './landmarks.js';
import { planRoof, putRoof } from './rooftops.js';
import { MON, Kit } from './monuments.js';

const TS = 512, N = 65;                 // tile size in metres, terrain samples per side (8 m)
const tiles = new Map();                // "i_j" -> parsed tile

self.onmessage = async e => {
  const m = e.data;
  try {
    if (m.t === 'block') await loadBlock(m);
    else if (m.t === 'near') buildNear(m);
    else if (m.t === 'paint') paint(m);
    else if (m.t === 'tops') { // roof heights on a 2 m grid, for sight lines and sunlight
      const t = tiles.get(m.k), a = roofs(buildings(t, true, true)), o = new Uint16Array(256 * 256); for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const i = (y >> 1) * 256 + (x >> 1), v = a[y * TS + x]; if (v > o[i]) o[i] = v; }
      self.postMessage({ t: 'tops', k: m.k, top: o }, [o.buffer]);
    }
    else if (m.t === 'curb') { const g = curbs(tiles.get(m.k)); self.postMessage({ t: 'curb', k: m.k, g }, [g.pos.buffer, g.nor.buffer, g.uv.buffer, g.idx.buffer]); }
  } catch (err) {
    self.postMessage({ t: 'error', msg: String(err && err.stack || err), of: m });
  }
};

// Shops whose front would sit under hand-built steps stay listed and searchable but are not drawn (width 0).
function buried(t) {
  for (const s of t.s) {
    const r = t.b[s[6]], m = r && MON[r[0] || -1]; if (!m || !m.solid) continue;
    const a = m.at[2] * Math.PI / 180, C = Math.cos(a), S = Math.sin(a), d = s[4] / 1000, x = t.i * TS + s[2] / 10 + Math.cos(d) - m.at[0], y = t.j * TS + s[3] / 10 + Math.sin(d) - m.at[1], u = x * C + y * S, v = y * C - x * S;
    if (m.solid.some(q => u > q[0] && u < q[1] && v > q[2] && v < q[3])) s[5] = 0;
  }
}
async function loadBlock(m) {
  const res = await fetch(m.url);
  if (!res.ok) throw new Error('HTTP ' + res.status + ' for ' + m.url);
  const data = JSON.parse(await res.text());
  self.postMessage({ t: 'bytes', n: m.bytes });
  for (const k in data) {
    const t = data[k], [i, j] = k.split('_').map(Number);
    const h = new Float32Array(N * N);
    for (let r = 0; r < N; r++) { let v = 0; for (let c = 0; c < N; c++) { v += t.h[r * N + c]; h[r * N + c] = v / 10; } }
    t.h = h; t.i = i; t.j = j;
    if (t.b) { fixUp(t.b); if (t.s) buried(t); }
    if (t.g) { t.g = Int32Array.from(t.g); decodeIndex(t); }
    tiles.set(k, t);
    const tr = [];
    const keep = b => { for (const a of Object.values(b)) if (a && a.buffer) tr.push(a.buffer); return b; };
    const out = { t: 'tile', k, i, j, h: h.slice(), b: t.b || null, s: t.s || null, v: t.v || null, core: !!(t.b || t.l.road) };
    if (t.g) { t.mask = streetMask(t); out.far = keep(buildings(t, true)); out.fronts = fronts(t); tr.push(out.fronts.buffer); }
    if (t.c) out.ctx = keep(context(t));
    out.shore = keep(shore(t));
    const w = inner(t); if (w) out.water = keep(w);
    if (t.t) { out.trees = Float32Array.from(t.t); if (t.g) { offCurb(t, out.trees); lawn(t, out.trees); } tr.push(out.trees.buffer); }
    if (t.f) { out.furn = Float32Array.from(t.f); tr.push(out.furn.buffer); }
    if (t.g) { out.solid = solid(t); tr.push(out.solid.buffer); }
    tr.push(out.h.buffer);
    self.postMessage(out, tr);
  }
  self.postMessage({ t: 'blockdone', id: m.id });
}

function buildNear(m) {
  const t = tiles.get(m.k); if (!t || !t.g) return;
  const g = buildings(t, false), top = roofs(g);
  self.postMessage({ t: 'near', k: m.k, g, top }, [top.buffer, ...Object.values(g).filter(a => a.buffer).map(a => a.buffer)]);
}
// Highest surface over each square meter, in 5 cm steps, so you can land on rooftops.
function roofs(g) {
  const o = new Uint16Array(TS * TS), P = g.pos, I = g.idx;
  for (let i = 0; i < I.length; i += 3) {
    const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ax = P[a], ay = -P[a + 2], bx = P[b] - ax, by = -P[b + 2] - ay, cx = P[c] - ax, cy = -P[c + 2] - ay, d = bx * cy - cx * by; if (Math.abs(d) < .02) continue;
    const x0 = Math.max(0, Math.ceil(ax + Math.min(0, bx, cx) - .5)), x1 = Math.min(TS - 1, Math.floor(ax + Math.max(0, bx, cx) - .5)), y0 = Math.max(0, Math.ceil(ay + Math.min(0, by, cy) - .5)), y1 = Math.min(TS - 1, Math.floor(ay + Math.max(0, by, cy) - .5));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + .5 - ax, py = y + .5 - ay, u = (px * cy - cx * py) / d, v = (bx * py - px * by) / d; if (u < -.001 || v < -.001 || u + v > 1.001) continue; const h = (P[a + 1] + u * (P[b + 1] - P[a + 1]) + v * (P[c + 1] - P[a + 1])) * 20; if (h > o[y * TS + x]) o[y * TS + x] = h; }
  }
  return o;
}

const hAt = (t, x, y) => {
  let a = x / 8, b = y / 8;
  a = a < 0 ? 0 : a > 63.999 ? 63.999 : a; b = b < 0 ? 0 : b > 63.999 ? 63.999 : b;
  const i = a | 0, j = b | 0, u = a - i, v = b - j, h = t.h, k = j * N + i;
  return h[k] * (1 - u) * (1 - v) + h[k + 1] * u * (1 - v) + h[k + N] * (1 - u) * v + h[k + N + 1] * u * v;
};

// Walk the packed geometry once to find where each building starts.
function decodeIndex(t) {
  const g = t.g, off = new Int32Array(t.b.length); let p = 0;
  for (let b = 0; b < off.length; b++) {
    off[b] = p; let np = g[p++];
    while (np--) {
      const s = g[p++]; let nr = g[p++]; if (!s) p++;
      while (nr--) { const n = g[p++]; p += n * (s ? 4 : 3); }
    }
  }
  t.off = off;
}

class Buf {
  constructor() { this.p = []; this.n = []; this.u = []; this.b = []; this.i = []; this.c = 0; }
  v(x, y, z, nx, ny, nz, u, l, b) { this.p.push(x, z, -y); this.n.push(nx * 127, nz * 127, -ny * 127); this.u.push(u, l); this.b.push(b); return this.c++; }
  done() {
    return { pos: new Float32Array(this.p), nor: Int8Array.from(this.n), uv: new Float32Array(this.u), bid: Uint16Array.from(this.b), idx: new Uint32Array(this.i) };
  }
}

function simplify(P, tol) {           // Douglas-Peucker on a closed ring of [x,y,z,w]
  if (P.length < 5) return P;
  let far = 0, fd = 0;
  for (let i = 1; i < P.length; i++) { const d = (P[i][0] - P[0][0]) ** 2 + (P[i][1] - P[0][1]) ** 2; if (d > fd) { fd = d; far = i; } }
  const Q = [...P, P[0]], keep = new Uint8Array(Q.length); keep[0] = keep[far] = keep[Q.length - 1] = 1;
  const st = [[0, far], [far, Q.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(), A = Q[a], B = Q[b], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1e-6;
    let m = tol, mi = -1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((Q[i][0] - A[0]) * dy - (Q[i][1] - A[1]) * dx) / L; if (d > m) { m = d; mi = i; } }
    if (mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  const o = P.filter((_, i) => keep[i]);
  return o.length < 3 ? P : o;
}
const area2 = R => { let a = 0; for (let i = 0, j = R.length - 1; i < R.length; j = i++) a += R[j][0] * R[i][1] - R[i][0] * R[j][1]; return a / 2; };

function buildings(t, far, bare) {
  const B = new Buf(), g = t.g;
  for (let b = 0; b < t.b.length; b++) {
    let p = t.off[b], np = g[p++], px = 0, py = 0;
    const parts = [];
    while (np--) {
      const s = g[p++]; let nr = g[p++]; const zt = s ? 0 : g[p++] / 10, rings = [];
      while (nr--) {
        const n = g[p++], R = [];
        for (let k = 0; k < n; k++) { px += g[p++]; py += g[p++]; const z = s ? g[p++] / 10 : zt; R.push([px / 20, py / 20, z, g[p++]]); }
        rings.push(R);
      }
      parts.push({ s, zt, rings });
    }
    const big = parts.length > 1, rec = t.b[b], lm = lmOf(rec), mon = lm && MON[rec[0] || -1], e = rec[8] / 10;
    const kit = lm && new Kit(B, b, mon ? mon.at[0] - t.i * TS : rec[16], mon ? mon.at[1] - t.j * TS : rec[17], e, mon ? mon.at[2] : -28.9, far);
    const lip = far || lm && !lm.plain || rec[7] < 80 ? 0 : LIP; // a waist-high wall around flat roofs, up close only
    if (lm) lm.kit = kit;
    if (!bare && !mon && (!lm || lm.plain)) { const P = t.rt || (t.rt = []); putRoof(B, b, P[b] || (P[b] = planRoof(parts, rec, b)), far, lip); }
    for (const q of parts) {
      let rings = q.rings;
      if (mon && mon.drop) { let z = -1e9, x = 0, y = 0; for (const v of rings[0]) { z = Math.max(z, v[2] - e); x += v[0]; y += v[1]; } const c = kit.inv(x / rings[0].length, y / rings[0].length), n = mon.drop(z, c[0], c[1], Math.abs(area2(rings[0]))); if (n === true) continue; if (n > 0) for (const v of rings[0]) v[2] = Math.min(v[2], e + n); }
      if (far && !lm) {
        const a = Math.abs(area2(rings[0]));
        if (big && a < 30 && q.zt < 60) continue;
        if (!q.s) rings = rings.filter((r, i) => !i || Math.abs(area2(r)) > 60).map(r => simplify(r, q.zt > 120 ? .7 : 1.1));
      }
      const low = lip && !q.s && Math.abs(area2(rings[0])) > 20 ? lip : 0;
      for (const R of rings) { wall(B, t, R, b, far, big, lip); if (low) parapet(B, t, R, b, low); }
      roof(B, low ? rings.map(R => R.map(v => [v[0], v[1], v[2] - low])) : rings, b, q.s, lm, rec[9]);
      if (lm && !q.s && !far && lm.f[0].kind < 8.5) coping(B, rings[0], b, lm);
    }
    if (mon) mon.make(kit, hAt, t);
  }
  return B.done();
}

// Which walls look onto a street or plaza: sample the paved surface just outside the wall.
function streetMask(t) {
  if (!t.l.walk && !t.l.road) return null;
  const c = new OffscreenCanvas(TS, TS), x = c.getContext('2d', { willReadFrequently: true });
  for (const n of ['walk', 'road', 'plaza']) { if (!t.l[n]) continue; x.beginPath(); for (const poly of t.l[n]) for (const r of poly) { let a = r[0], b = r[1]; x.moveTo(a / 10, b / 10); for (let i = 2; i < r.length; i += 2) { a += r[i]; b += r[i + 1]; x.lineTo(a / 10, b / 10); } x.closePath(); } x.fill('evenodd'); }
  const d = x.getImageData(0, 0, TS, TS).data, o = new Uint8Array(TS * TS); for (let i = 0; i < o.length; i++) o[i] = d[i * 4 + 3] > 110 ? 1 : 0; return o;
}
function facesStreet(t, a, c, nx, ny) {
  const m = t.mask; if (!m) return false; let n = 0;
  for (const s of [.25, .5, .75]) for (const d of [1.6, 3.2, 5, 6.8]) { const x = Math.floor(a[0] + (c[0] - a[0]) * s + nx * d), y = Math.floor(a[1] + (c[1] - a[1]) * s + ny * d); if (m[(y < 0 ? 0 : y > 511 ? 511 : y) * TS + (x < 0 ? 0 : x > 511 ? 511 : x)]) { n++; break; } }
  return n > 1;
}
function fronts(t) { // [building, middle x, y, outward x, y, length, foot, top] per street-facing wall
  const o = [], g = t.g;
  for (let b = 0; b < t.b.length; b++) {
    let p = t.off[b], np = g[p++], px = 0, py = 0;
    while (np--) {
      const s = g[p++]; let nr = g[p++]; const zt = s ? 0 : g[p++] / 10;
      while (nr--) {
        const n = g[p++], R = []; for (let k = 0; k < n; k++) { px += g[p++]; py += g[p++]; const z = s ? g[p++] / 10 : zt; R.push([px / 20, py / 20, z, g[p++]]); }
        if (!s) R.forEach((a, i) => { const c = R[(i + 1) % n], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy); if (a[3] !== 0 || L < 4.5) return; const nx = dy / L, ny = -dx / L; if (facesStreet(t, a, c, nx, ny)) o.push(b, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, nx, ny, L, hAt(t, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2), zt); });
      }
    }
  }
  return new Float32Array(o);
}

// Cornice outline: distance out from the wall, height from its top, both in metres.
const CORN = [[0, -1.02], [.09, -1.0], [.09, -.62], [.17, -.56], [.44, -.27], [.60, -.21], [.62, -.03], [.0, .05]];
function cornice(B, a, c, nx, ny, L, b, k, e0, e1) {
  const tx = (c[0] - a[0]) / L, ty = (c[1] - a[1]) / L, n = CORN.length, z = a[2], P = CORN.map(q => [q[0] * k, q[1] * k]);
  const at = (end, q) => end ? [c[0] + nx * q[0] + tx * e1 * q[0], c[1] + ny * q[0] + ty * e1 * q[0], z + q[1]] : [a[0] + nx * q[0] - tx * e0 * q[0], a[1] + ny * q[0] - ty * e0 * q[0], z + q[1]];
  for (let i = 0; i + 1 < n; i++) {
    const q = P[i], r = P[i + 1], du = r[0] - q[0], dv = r[1] - q[1], l = Math.hypot(du, dv) || 1, o = dv / l, w = -du / l, A = at(0, q), C = at(1, q), D = at(1, r), E = at(0, r), v0 = i / (n - 1), v1 = (i + 1) / (n - 1), j = B.v(...A, nx * o, ny * o, w, -10, v0, b);
    B.v(...C, nx * o, ny * o, w, -10 - L, v0, b); B.v(...D, nx * o, ny * o, w, -10 - L, v1, b); B.v(...E, nx * o, ny * o, w, -10, v1, b); B.i.push(j, j + 1, j + 2, j, j + 2, j + 3);
  }
  for (const s of [0, 1]) { const d = s ? 1 : -1, j = B.c; for (const q of P) B.v(...at(s, q), tx * d, ty * d, 0, -10, .1, b); for (let i = 1; i + 1 < n; i++) s ? B.i.push(j, j + i + 1, j + i) : B.i.push(j, j + i, j + i + 1); }
}

const LIP = .95;
// Inner face and stone coping of the wall that runs around a flat roof.
function parapet(B, t, R, b, h) {
  const n = R.length, w = .3, r = t.b[b], cop = r[9] < 5 ? 0xb9b1a2 : 0x8d9091, T = R.map((a, i) => { const c = R[(i + 1) % n], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy) || 1e-6; return [dx / L, dy / L, L]; });
  const IN = R.map((a, i) => { const p = T[(i - 1 + n) % n], q = T[i], bx = -(p[1] + q[1]), by = p[0] + q[0], k = bx * -q[1] + by * q[0], m = k > .5 ? w / k : w * .7; return [a[0] + bx * m, a[1] + by * m]; });
  for (let i = 0; i < n; i++) {
    const a = R[i], j = (i + 1) % n, c = R[j]; if (a[3] < 0 || T[i][2] < .5) continue; const nx = -T[i][1], ny = T[i][0], z = a[2], A = IN[i], C = IN[j];
    let k = B.v(C[0], C[1], z - h, nx, ny, 0, -105, 0x8f887c, b); B.v(A[0], A[1], z - h, nx, ny, 0, -105, 0x8f887c, b); B.v(A[0], A[1], z, nx, ny, 0, -105, 0x8f887c, b); B.v(C[0], C[1], z, nx, ny, 0, -105, 0x8f887c, b); B.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    k = B.v(a[0], a[1], z, 0, 0, 1, -111, cop, b); B.v(c[0], c[1], z, 0, 0, 1, -111, cop, b); B.v(C[0], C[1], z, 0, 0, 1, -111, cop, b); B.v(A[0], A[1], z, 0, 0, 1, -111, cop, b); B.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
}

function wall(B, t, R, b, far, big, lip = 0) {
  const F = R.map((a, i) => { const c = R[(i + 1) % R.length], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy); return a[3] >= 0 && L >= .04 && facesStreet(t, a, c, dy / L, -dx / L); });
  const r = t.b[b], lm = lmOf(r), trim = !lm && !far && r[9] < 4 && r[5] > 2 && r[4] < 1945 && r[7] > 85, seed = ((r[0] || b * 7919) * .61803) % 1, ck = (r[9] === 3 ? 1.25 : r[9] === 1 ? .9 : 1) * (.8 + .5 * (seed * 7.7 % 1));
  for (let i = 0; i < R.length; i++) {
    const a = R[i], c = R[(i + 1) % R.length]; if (a[3] < 0) continue;
    const dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy); if (L < .04) continue;
    const base0 = a[3] ? a[3] / 10 - lip : hAt(t, a[0], a[1]) - .6, base1 = a[3] ? a[3] / 10 - lip : hAt(t, c[0], c[1]) - .6;
    if (a[2] - base0 < .02 && c[2] - base1 < .02) continue;
    const nx = dy / L, ny = -dx / L;
    let f = F[i] ? -L : a[3] && !big && !lm && t.b[b][9] < 5 ? L + 1e4 : L; // sign and offset tell the shader: street front, lot line, or neither
    if (lm && lm.pick) { const q = lm.kit.inv((a[0] + c[0]) / 2, (a[1] + c[1]) / 2), n = lm.kit.dir(nx, ny), v = lm.pick(n[0], n[1], q[0], q[1], Math.max(a[2], c[2]) - r[8] / 10); if (v) f += Math.sign(f) * 2e4 * v; }
    const k = B.v(a[0], a[1], Math.min(base0, a[2]), nx, ny, 0, 0, f, b);
    B.v(c[0], c[1], Math.min(base1, c[2]), nx, ny, 0, L, f, b); B.v(c[0], c[1], c[2], nx, ny, 0, L, f, b); B.v(a[0], a[1], a[2], nx, ny, 0, 0, f, b);
    if (trim && F[i] && L > 2.2 && Math.abs(a[2] - r[8] / 10 - r[7] / 10) < 1.6 && Math.abs(a[2] - c[2]) < .1) { const n = R.length, turn = (j, m) => { const u = R[(j + n) % n], v = R[(j + 1 + n) % n], w = R[(m + 1 + n) % n]; return (v[0] - u[0]) * (w[1] - v[1]) - (v[1] - u[1]) * (w[0] - v[0]) > 1 ? 1 : 0; }; cornice(B, a, c, nx, ny, L, b, ck, F[(i - 1 + n) % n] ? turn(i - 1, i) : 0, F[(i + 1) % n] ? turn(i, i + 1) : 0); }
    B.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
}

// A stone band capping every setback of a landmark, so windows never run into the roof edge.
function coping(B, R, b, lm) {
  const c = lm.f[lm.f.length - 1], g = c.base > 4.5 && c.base < 6.5 && c.kind !== 6 ? .35 : 1.15, col = c.c, u = -(100 + (c.mat === 5 ? 11 : c.mat === 4 ? 5 : c.mat < 2 ? 6 : 0)), n = R.length, o = .16;
  for (let i = 0; i < n; i++) {
    const a = R[i], d = R[(i + 1) % n], dx = d[0] - a[0], dy = d[1] - a[1], L = Math.hypot(dx, dy); if (a[3] < 0 || L < .5 || a[3] && a[2] - a[3] / 10 < 2.5) continue;
    const nx = dy / L, ny = -dx / L, z = a[2], P = [[0, -g], [o, -g], [o, .12], [-.35, .12]];
    for (let j = 0; j < 3; j++) { const p = P[j], q = P[j + 1], w = q[0] - p[0], h = q[1] - p[1], l = Math.hypot(w, h), ux = nx * h / l, uy = ny * h / l, uz = -w / l, k = B.v(a[0] + nx * p[0], a[1] + ny * p[0], z + p[1], ux, uy, uz, u, col, b); B.v(d[0] + nx * p[0], d[1] + ny * p[0], z + p[1], ux, uy, uz, u, col, b); B.v(d[0] + nx * q[0], d[1] + ny * q[0], z + q[1], ux, uy, uz, u, col, b); B.v(a[0] + nx * q[0], a[1] + ny * q[0], z + q[1], ux, uy, uz, u, col, b); B.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  }
}

function roof(B, rings, b, sloped, lm, style) {
  const f = [], ho = []; let nx = 0, ny = 0, nz = 0;
  rings.forEach((r, i) => { if (i) ho.push(f.length / 2); for (const v of r) f.push(v[0], v[1]); });
  if (sloped) {
    const r = rings[0];
    for (let i = 0; i < r.length; i++) { const a = r[i], c = r[(i + 1) % r.length]; nx += (a[1] - c[1]) * (a[2] + c[2]); ny += (a[2] - c[2]) * (a[0] + c[0]); nz += (a[0] - c[0]) * (a[1] + c[1]); }
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
  } else nz = 1;
  // steep glass goes on as facade; sloping landmark roofs get their own material
  const sl = sloped && lm && (nz < .62 ? lm.steep : lm.slope), gl = sloped && nz < .8 && !sl && (lm ? lm.f[0].base === 5 : style === 5 || style === 6), hl = Math.hypot(nx, ny) || 1, tx = -ny / hl, ty = nx / hl; let u0 = 1e9, u1 = -1e9;
  if (gl) for (const v of rings[0]) { const u = v[0] * tx + v[1] * ty; u0 = Math.min(u0, u); u1 = Math.max(u1, u); }
  let k0 = B.c;
  for (const r of rings) for (const v of r) gl ? B.v(v[0], v[1], v[2], nx, ny, nz, v[0] * tx + v[1] * ty - u0, u1 - u0, b) : sl ? B.v(v[0], v[1], v[2], nx, ny, nz, -(100 + sl[0]), sl[1], b) : B.v(v[0], v[1], v[2], nx, ny, nz, -1, 0, b);
  let tri = earcut(f, ho);
  if (!tri.length && f.length === 6) tri = [0, 1, 2];
  for (let i = 0; i < tri.length; i += 3) {
    const a = tri[i], c = tri[i + 1], d = tri[i + 2];
    const cr = (f[c * 2] - f[a * 2]) * (f[d * 2 + 1] - f[a * 2 + 1]) - (f[c * 2 + 1] - f[a * 2 + 1]) * (f[d * 2] - f[a * 2]);
    if (cr >= 0) B.i.push(k0 + a, k0 + c, k0 + d); else B.i.push(k0 + a, k0 + d, k0 + c);
  }
}

// Neighbouring boroughs and New Jersey: plain massing only.
function context(t) {
  const c = t.c, P = [], NN = [], I = [], C = []; let p = 0, n = 0;
  const put = (x, y, z, a, b, d, s) => { P.push(x, z, -y); NN.push(a * 127, d * 127, -b * 127); C.push(s, s, s); return n++; };
  while (p < c.length) {
    const h = c[p++], m = c[p++], R = []; let x = 0, y = 0;
    for (let i = 0; i < m; i++) { x += c[p++]; y += c[p++]; R.push([x / 2, y / 2]); }
    const g = hAt(t, R[0][0], R[0][1]), z = g + h, s = 150 + ((x * 31 + y * 17) & 63), f = R.flat();
    for (let i = 0; i < m; i++) {
      const a = R[i], b = R[(i + 1) % m], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, k = n;
      put(...a, g - 3, dy / L, -dx / L, 0, s); put(...b, g - 3, dy / L, -dx / L, 0, s); put(...b, z, dy / L, -dx / L, 0, s); put(...a, z, dy / L, -dx / L, 0, s);
      I.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    const k = n; for (const a of R) put(...a, z, 0, 0, 1, s - 22);
    const tr = earcut(f); for (let i = 0; i < tr.length; i += 3) {
      const [a, b, d] = [tr[i], tr[i + 1], tr[i + 2]];
      const cr = (R[b][0] - R[a][0]) * (R[d][1] - R[a][1]) - (R[b][1] - R[a][1]) * (R[d][0] - R[a][0]);
      cr > 0 ? I.push(k + a, k + b, k + d) : I.push(k + a, k + d, k + b);
    }
  }
  return { pos: new Float32Array(P), nor: Int8Array.from(NN), col: Uint8Array.from(C), idx: new Uint32Array(I) };
}

const ring = r => { const o = []; let x = 0, y = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; o.push([x / 10, y / 10]); } return o; };

// Vertical bulkhead where land meets water, so the island has an edge.
function shore(t) {
  const P = [], I = []; let n = 0;
  const edge = v => v < -.6 || v > TS + .6;
  for (const poly of t.l.land || []) for (const r of poly) {
    const R = ring(r);
    for (let i = 0; i < R.length; i++) {
      const a = R[i], b = R[(i + 1) % R.length];
      if ((edge(a[0]) && Math.abs(a[0] - b[0]) < .3) || (edge(a[1]) && Math.abs(a[1] - b[1]) < .3)) continue;
      P.push(a[0], -4, -a[1], b[0], -4, -b[1], b[0], hAt(t, ...b) + .05, -b[1], a[0], hAt(t, ...a) + .05, -a[1]);
      I.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
    }
  }
  return { pos: new Float32Array(P), idx: new Uint32Array(I) };
}

// Lakes, reservoir, pools and fountains sit in cut-outs of the terrain.
function inner(t) {
  const P = [], I = [], S = [], SI = []; let n = 0, sn = 0;
  const all = [...(t.l.water || []), ...(t.l.pool || [])], lev = [...(t.wl || []), ...(t.pl || [])];
  for (let q = 0; q < all.length; q++) {
    const Rs = all[q].map(ring), lv = lev[q] / 10;
    const f = [], ho = []; Rs.forEach((r, i) => { if (i) ho.push(f.length / 2); for (const v of r) f.push(...v); });
    for (let i = 0; i < f.length; i += 2) P.push(f[i], lv, -f[i + 1]);
    const tr = earcut(f, ho);
    for (let i = 0; i < tr.length; i += 3) {
      const [a, b, c] = [tr[i], tr[i + 1], tr[i + 2]];
      const cr = (f[b * 2] - f[a * 2]) * (f[c * 2 + 1] - f[a * 2 + 1]) - (f[b * 2 + 1] - f[a * 2 + 1]) * (f[c * 2] - f[a * 2]);
      cr > 0 ? I.push(n + a, n + b, n + c) : I.push(n + a, n + c, n + b);
    }
    n += f.length / 2;
    for (const R of Rs) for (let i = 0; i < R.length; i++) {
      const a = R[i], b = R[(i + 1) % R.length];
      if ((a[0] < 0 && b[0] < 0) || (a[0] > TS && b[0] > TS) || (a[1] < 0 && b[1] < 0) || (a[1] > TS && b[1] > TS)) continue;
      S.push(a[0], lv - .3, -a[1], b[0], lv - .3, -b[1], b[0], hAt(t, ...b) + .04, -b[1], a[0], hAt(t, ...a) + .04, -a[1]);
      SI.push(sn, sn + 1, sn + 2, sn, sn + 2, sn + 3); sn += 4;
    }
  }
  return n ? { pos: new Float32Array(P), idx: new Uint32Array(I), spos: new Float32Array(S), sidx: new Uint32Array(SI) } : null;
}

// A raised curb along every roadway edge, dropped to street level at the crosswalks.
function curbs(t) {
  const P = [], N = [], T = [], I = [], cross = []; let n = 0;
  for (const l of t.ln || []) if (l[0] === 3) { let X = l[4], Y = l[5]; cross.push([X / 10, Y / 10]); for (let i = 6; i < l.length; i += 2) { X += l[i]; Y += l[i + 1]; } cross.push([X / 10, Y / 10]); }
  const prof = [[0, -.06], [0, .125], [.03, .15], [.17, .155], [1.05, -.05]], pn = [[-1, 0], [-1, .15], [-.5, .85], [.05, 1], [.2, .98]];
  const edge = (a, b) => (a[0] < .02 && b[0] < .02) || (a[0] > TS - .02 && b[0] > TS - .02) || (a[1] < .02 && b[1] < .02) || (a[1] > TS - .02 && b[1] > TS - .02);
  for (const poly of t.l.road || []) poly.forEach((q, qi) => {
    let R = ring(q); if (R.length > 1 && Math.hypot(R[0][0] - R[R.length - 1][0], R[0][1] - R[R.length - 1][1]) < .02) R.pop(); if (R.length < 3) return;
    let A = 0; R.forEach((p, i) => { const s = R[(i + 1) % R.length]; A += p[0] * s[1] - s[0] * p[1]; }); if (Math.abs(A) < 12) return;
    const D = []; R.forEach((p, i) => { const s = R[(i + 1) % R.length], L = Math.hypot(s[0] - p[0], s[1] - p[1]), m = Math.max(1, Math.ceil(L / 6)); if (L < .01) return; for (let k = 0; k < m; k++) D.push([p[0] + (s[0] - p[0]) * k / m, p[1] + (s[1] - p[1]) * k / m]); });
    const sg = (A > 0) === (qi === 0) ? 1 : -1, M = D.length, nrm = D.map((p, i) => { const a = D[(i + M - 1) % M], b = D[(i + 1) % M]; let ux = p[0] - a[0], uy = p[1] - a[1], vx = b[0] - p[0], vy = b[1] - p[1]; const lu = Math.hypot(ux, uy) || 1, lv = Math.hypot(vx, vy) || 1; ux /= lu; uy /= lu; vx /= lv; vy /= lv; let mx = uy + vy, my = -ux - vx; const l = Math.hypot(mx, my) || 1; mx /= l; my /= l; const c = Math.max(.55, mx * uy - my * ux); return [mx / c * sg, my / c * sg]; });
    const row = D.map((p, i) => {
      let k = 1; for (const c of cross) { const d = Math.hypot(c[0] - p[0], c[1] - p[1]); if (d < 3.4) k = Math.min(k, Math.max(.12, (d - 1.7) / 1.7)); }
      const h = hAt(t, Math.min(TS, Math.max(0, p[0])), Math.min(TS, Math.max(0, p[1]))), s = n; for (let j = 0; j < 5; j++) { const o = prof[j][0], x = p[0] + nrm[i][0] * o, y = p[1] + nrm[i][1] * o; P.push(x, h + (prof[j][1] > 0 ? prof[j][1] * k : prof[j][1]), -y); const a = pn[j]; N.push(nrm[i][0] * a[0], a[1], -nrm[i][1] * a[0]); T.push(x / TS, 1 - y / TS); n++; } return s;
    });
    for (let i = 0; i < M; i++) { const j = (i + 1) % M; if (edge(D[i], D[j])) continue; const a = row[i], b = row[j]; for (let e = 0; e < 4; e++) sg < 0 ? I.push(a + e, b + e, b + e + 1, a + e, b + e + 1, a + e + 1) : I.push(a + e, b + e + 1, b + e, a + e, a + e + 1, b + e + 1); }
  });
  return { pos: new Float32Array(P), nor: new Float32Array(N), uv: new Float32Array(T), idx: new Uint32Array(I) };
}

// 1 m occupancy grid so you cannot walk through walls.
function solid(t) {
  const c = new OffscreenCanvas(TS, TS), x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000';
  const g = t.g;
  for (let b = 0; b < t.b.length; b++) {
    const lm = lmOf(t.b[b]), mon = lm && MON[t.b[b][0] || -1];
    if (mon && mon.solid) { const a = mon.at[2] * Math.PI / 180, C = Math.cos(a), S = Math.sin(a), ox = mon.at[0] - t.i * TS, oy = mon.at[1] - t.j * TS; for (const [x0, x1, y0, y1] of mon.solid) { x.beginPath(); for (const [u, v] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) x.lineTo(ox + u * C - v * S, oy + u * S + v * C); x.fill(); } }
    if (lm && lm.open) continue; // you can walk through the Washington Square Arch
    let p = t.off[b], np = g[p++], px = 0, py = 0; const e = t.b[b][8] / 10;
    while (np--) {
      const s = g[p++]; let nr = g[p++]; if (!s) p++;
      x.beginPath(); let low = false;
      while (nr--) {
        const n = g[p++];
        for (let k = 0; k < n; k++) { px += g[p++]; py += g[p++]; if (s) p++; const w = g[p++]; if (w === 0 || (w > 0 && w / 10 < e + 3)) low = true; k ? x.lineTo(px / 20, py / 20) : x.moveTo(px / 20, py / 20); }
        x.closePath();
      }
      if (low) x.fill('evenodd');
    }
  }
  const d = x.getImageData(0, 0, TS, TS).data, o = new Uint8Array(TS * TS);
  for (let i = 0; i < o.length; i++) o[i] = d[i * 4 + 3] > 110 ? 1 : 0;
  return o;
}

/* ---------- ground painting ---------- */
const COL = { land: '#8d877c', ctx: '#8b897f', park: '#5f7a43', grass: '#6c8a4a', wood: '#4d6838', lot: '#6a6967', rail: '#6f675c', turf: '#5d8a48', court: '#4f7a72', play: '#a08a72', sand: '#cbb98e', rock: '#8c8780', plaza: '#a8a297', walk: '#b1aca2', road: '#4f4e4d' };

function paint(m) {
  const t = tiles.get(m.k); if (!t) return;
  const S = m.size, sub = m.sub || [0, 0, TS], c = new OffscreenCanvas(S, S), x = c.getContext('2d'), k = S / sub[2], hi = S >= 1024, core = !!t.l.road || !!t.b;
  x.setTransform(k, 0, 0, -k, -sub[0] * k, S + sub[1] * k); x.lineJoin = 'round';
  const path = P => { x.beginPath(); for (const poly of P) for (const r of poly) { let a = r[0], b = r[1]; x.moveTo(a / 10, b / 10); for (let i = 2; i < r.length; i += 2) { a += r[i]; b += r[i + 1]; x.lineTo(a / 10, b / 10); } x.closePath(); } };
  const fill = (n, s) => { const P = t.l[n]; if (!P) return false; path(P); x.fillStyle = s || COL[n]; x.fill('evenodd'); return true; };
  fill('land', core ? COL.land : COL.ctx);
  for (const n of ['park', 'grass', 'wood', 'lot', 'rail', 'sand', 'rock']) fill(n);
  if (hi) speckle(x, t, ['park', 'grass', 'wood'], S);
  const line = (l, w, s, dash) => { x.beginPath(); let a = l[4], b = l[5]; x.moveTo(a / 10, b / 10); for (let i = 6; i < l.length; i += 2) { a += l[i]; b += l[i + 1]; x.lineTo(a / 10, b / 10); } x.lineWidth = w; x.strokeStyle = s; x.setLineDash(dash || []); x.stroke(); };
  const L = t.ln || [];
  x.lineCap = 'round';
  for (const l of L) if (l[0] === 7) line(l, l[1] / 10, '#9a8768');
  for (const l of L) if (l[0] === 6) { line(l, 3, '#6b6259'); if (hi) { x.lineCap = 'butt'; line(l, 2.5, '#4f463d', [.35, .5]); x.lineCap = 'round'; line(l, 1.7, '#8f8f92'); line(l, 1.45, '#5d554c'); } }
  for (const l of L) if (l[0] === 0) line(l, l[1] / 10, '#a9a294');
  for (const l of L) if (l[0] === 1) { line(l, l[1] / 10, '#99938a'); if (hi) { x.lineCap = 'butt'; line(l, l[1] / 10, '#7f7a72', [.12, .28]); x.lineCap = 'round'; } }
  for (const l of L) if (l[0] === 5) line(l, l[1] / 10, '#6c6c6c');
  for (const n of ['play', 'turf', 'court']) if (fill(n) && hi && n !== 'play') { x.save(); x.clip('evenodd'); x.setLineDash([]); x.lineWidth = .5; x.strokeStyle = 'rgba(245,245,240,.8)'; x.stroke(); x.restore(); }
  fill('plaza');
  if (fill('walk') && hi) { flags(x, t, 'walk', m.sub); }
  if (t.l.plaza && hi) flags(x, t, 'plaza', m.sub);
  // curb line, then roadway
  if (t.l.road) {
    path(t.l.road); x.setLineDash([]); if (hi) { x.lineWidth = .36; x.strokeStyle = '#c9c4ba'; x.stroke(); }
    x.fillStyle = COL.road; x.fill('evenodd');
    if (hi) { x.save(); x.clip('evenodd'); wear(x, t); marks(x, t, L, line); x.restore(); }
  }
  for (const l of L) if (l[0] === 2) { x.lineCap = 'butt'; line(l, l[1] / 10, core && t.l.road ? '#5b7f55' : '#8d8d86'); if (hi) line(l, .12, '#e8e6dd', [1.2, 2.4]); }
  x.globalCompositeOperation = 'destination-out'; fill('water', '#000'); fill('pool', '#000');
  // keep a strict land mask so the shoreline can be cut out exactly
  if (t.l.land) { x.globalCompositeOperation = 'destination-in'; path(t.l.land); x.fillStyle = '#000'; x.fill('evenodd'); }
  const bmp = c.transferToImageBitmap(); let mask = null;
  if (m.sub && t.l.road) { // R: distance to the curb (half = on it), G: white paint, B: yellow paint. The shader redraws these edges sharp at any zoom.
    const D = .6, n = 9; x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, S, S); x.setTransform(k, 0, 0, -k, -sub[0] * k, S + sub[1] * k); x.setLineDash([]); x.lineJoin = 'round';
    const ramp = (a, b) => { for (let i = 0; i < n; i++) { const d = D * (1 - i / n), v = Math.round(255 * (a + (b - a) * (1 - d / D))); x.lineWidth = d * 2; x.strokeStyle = `rgb(${v},0,0)`; x.stroke(); } };
    path(t.l.road); ramp(0, .5); x.save(); x.clip('evenodd'); x.fillStyle = '#f00'; x.fillRect(sub[0], sub[1], sub[2], sub[2]); path(t.l.road); ramp(1, .5); marks(x, t, L, line, { w: '#0f0', y: '#00f', road: '#f00', mask: true }); x.restore(); mask = c.transferToImageBitmap();
  }
  self.postMessage({ t: m.sub ? 'detail' : 'paint', k: m.k, size: S, sub: m.sub, bmp, mask, dir: mask && curbDir(t, m.sub) }, mask ? [bmp, mask] : [bmp]);
}
// The census puts some street trees on the curb or just over it: stand those a full pit's width inside the sidewalk.
function offCurb(t, T) {
  const Q = []; for (const poly of t.l.road || []) for (const r of poly) { let a = r[0], b = r[1]; const o = [a, b]; for (let i = 2; i < r.length; i += 2) { a += r[i]; b += r[i + 1]; o.push(a, b); } for (let i = 0, n = o.length; i < n; i += 2) { const x = o[i], y = o[i + 1], u = o[(i + 2) % n], v = o[(i + 3) % n]; for (let k = Math.floor((Math.min(y, v) - 11) / 80); k <= Math.floor((Math.max(y, v) + 11) / 80); k++) (Q[k + 9] || (Q[k + 9] = [])).push([x, y, u, v]); } }
  const edge = (a, c) => a === c && (a <= 0 || a >= TS * 10);
  for (let i = 0; i < T.length; i += 4) {
    if (T[i + 3]) continue; const x = T[i], y = T[i + 1], L = Q[Math.floor(y / 80) + 9]; if (!L) continue; let q = 121, px = 0, py = 0, ex = 0, ey = 0, inn = false;
    for (const [a, b, c, d] of L) {
      if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) inn = !inn; if (edge(a, c) || edge(b, d)) continue;
      const dx = c - a, dy = d - b, l = dx * dx + dy * dy; if (!l) continue; const k = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / l)), ox = a + dx * k, oy = b + dy * k, w = (x - ox) ** 2 + (y - oy) ** 2; if (w < q) { q = w; px = ox; py = oy; ex = dx; ey = dy; }
    }
    if (q >= 121) continue; let vx = x - px, vy = y - py, h = Math.hypot(vx, vy); if (h < .5) { const m = Math.hypot(ex, ey); vx = -ey / m; vy = ex / m; if (inn) { vx = -vx; vy = -vy; } } else { vx /= h; vy /= h; if (inn) { vx = -vx; vy = -vy; } }
    T[i] = px + vx * 11; T[i + 1] = py + vy * 11;
  }
}
// Trees that stand in a park or on grass get type 3: the same tree, but no stone pit around the trunk.
function lawn(t, T) {
  const P = []; for (const n of ['park', 'grass', 'wood']) for (const poly of t.l[n] || []) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const R = poly.map(r => { let a = r[0], b = r[1]; const o = [a, b]; for (let i = 2; i < r.length; i += 2) { a += r[i]; b += r[i + 1]; o.push(a, b); } for (let i = 0; i < o.length; i += 2) { x0 = Math.min(x0, o[i]); x1 = Math.max(x1, o[i]); y0 = Math.min(y0, o[i + 1]); y1 = Math.max(y1, o[i + 1]); } return o; }); P.push([x0, x1, y0, y1, R]); }
  for (let i = 0; i < T.length; i += 4) {
    if (T[i + 3]) continue; const x = T[i], y = T[i + 1];
    for (const [x0, x1, y0, y1, R] of P) { if (x < x0 || x > x1 || y < y0 || y > y1) continue; let c = false; for (const o of R) for (let a = 0, n = o.length, b = n - 2; a < n; b = a, a += 2) if (o[a + 1] > y !== o[b + 1] > y && x < (o[b] - o[a]) * (y - o[a + 1]) / (o[b + 1] - o[a + 1]) + o[a]) c = !c; if (c) { T[i + 3] = 3; break; } }
  }
}
// Which way the nearest straight curb runs, every 2 m, so sidewalk flags can follow it: 0 = the Manhattan grid, then steps of 3 degrees.
function curbDir(t, sub) {
  const E = [], M = 45, x0 = sub[0], y0 = sub[1], D = sub[2], o = new Uint8Array(4096);
  for (const poly of t.l.road) for (const r of poly) {
    let a = r[0], b = r[1]; const X = [a / 10], Y = [b / 10]; for (let i = 2; i < r.length; i += 2) { a += r[i]; b += r[i + 1]; X.push(a / 10); Y.push(b / 10); }
    for (let i = 0, n = X.length; i < n; i++) {
      const j = (i + 1) % n, ax = X[i], ay = Y[i], dx = X[j] - ax, dy = Y[j] - ay, L = Math.hypot(dx, dy);
      if (L < 7 || Math.max(ax, X[j]) < x0 - M || Math.min(ax, X[j]) > x0 + D + M || Math.max(ay, Y[j]) < y0 - M || Math.min(ay, Y[j]) > y0 + D + M) continue;
      if ((ax < .5 || ax > TS - .5) && Math.abs(dx) < .05 || (ay < .5 || ay > TS - .5) && Math.abs(dy) < .05) continue; // the edge of the tile, not a curb
      let g = (Math.atan2(dx, dy) * 180 / Math.PI - 29) % 90; if (g < 0) g += 90; E.push([ax, ay, dx, dy, L * L, g < 4.5 || g > 85.5 ? 0 : Math.round(g / 3)]);
    }
  }
  for (let j = 0, q = 0; j < 64; j++) for (let i = 0; i < 64; i++, q++) {
    const px = x0 + (i + .5) * D / 64, py = y0 + D - (j + .5) * D / 64; let best = 1e9, v = 0;
    for (const e of E) { const u = Math.max(0, Math.min(1, ((px - e[0]) * e[2] + (py - e[1]) * e[3]) / e[4])), a = px - e[0] - e[2] * u, b = py - e[1] - e[3] * u, d = a * a + b * b; if (d < best) { best = d; v = e[5]; } }
    o[q] = v * 4;
  }
  return o;
}
function rnd(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function speckle(x, t, names, S) {
  const r = rnd((t.i + 40) * 977 + (t.j + 60) * 131 + 7);
  for (const n of names) {
    if (!t.l[n]) continue;
    x.save(); x.beginPath(); for (const p of t.l[n]) for (const q of p) { let a = q[0], b = q[1]; x.moveTo(a / 10, b / 10); for (let i = 2; i < q.length; i += 2) { a += q[i]; b += q[i + 1]; x.lineTo(a / 10, b / 10); } x.closePath(); }
    x.clip('evenodd');
    for (let i = 0; i < 2200; i++) { const v = r(); x.fillStyle = v < .4 ? 'rgba(70,92,40,.16)' : v < .75 ? 'rgba(150,165,95,.13)' : 'rgba(120,100,70,.12)'; x.beginPath(); x.ellipse(r() * TS, r() * TS, 1 + r() * 6, 1 + r() * 4, r() * 3, 0, 7); x.fill(); }
    x.restore();
  }
}
// Sidewalk flags: 1.5 m squares aligned with the Manhattan grid (29 degrees).
function flags(x, t, n, sharp) {
  x.save(); x.beginPath(); for (const p of t.l[n]) for (const q of p) { let a = q[0], b = q[1]; x.moveTo(a / 10, b / 10); for (let i = 2; i < q.length; i += 2) { a += q[i]; b += q[i + 1]; x.lineTo(a / 10, b / 10); } x.closePath(); }
  x.clip('evenodd');
  const r = rnd((t.i + 40) * 313 + (t.j + 60) * 71 + 3);
  for (let i = 0; i < 1400; i++) { x.fillStyle = r() < .5 ? 'rgba(60,55,50,.07)' : 'rgba(235,230,220,.09)'; x.beginPath(); x.ellipse(r() * TS, r() * TS, 1 + r() * 5, .6 + r() * 3, r() * 3, 0, 7); x.fill(); }
  if (sharp) return x.restore(); // close up, the shader draws the joints
  const a = -29 * Math.PI / 180; x.translate(256, 256); x.rotate(a); x.beginPath();
  for (let v = -372; v < 372; v += 1.52) { x.moveTo(v, -372); x.lineTo(v, 372); x.moveTo(-372, v); x.lineTo(372, v); }
  x.setLineDash([]); x.lineWidth = .07; x.strokeStyle = 'rgba(70,66,60,.5)'; x.stroke(); x.restore();
}
function wear(x, t) {
  const r = rnd((t.i + 40) * 733 + (t.j + 60) * 59 + 11);
  for (let i = 0; i < 1500; i++) {
    const v = r(), X = r() * TS, Y = r() * TS;
    if (v < .8) { x.fillStyle = v < .4 ? 'rgba(20,20,22,.10)' : 'rgba(150,150,150,.07)'; x.beginPath(); x.ellipse(X, Y, 1 + r() * 8, .4 + r() * 1.2, -.506 + (r() < .5 ? 1.571 : 0), 0, 7); x.fill(); }
    else if (v < .9) { x.save(); x.translate(X, Y); x.rotate(-.506); x.fillStyle = 'rgba(32,33,36,.55)'; x.fillRect(0, 0, 1 + r() * 4, 1 + r() * 2.5); x.restore(); }
    else { x.fillStyle = '#35363a'; x.beginPath(); x.arc(X, Y, .36, 0, 7); x.fill(); }
  }
}
function offset(l, d) { // shifted copy of a delta-coded line
  const P = []; let a = l[4], b = l[5]; P.push([a, b]); for (let i = 6; i < l.length; i += 2) { a += l[i]; b += l[i + 1]; P.push([a, b]); }
  const o = [l[0], l[1], l[2], l[3]]; let px = 0, py = 0;
  P.forEach((p, i) => { const q = P[Math.max(0, i - 1)], s = P[Math.min(P.length - 1, i + 1)], dx = s[0] - q[0], dy = s[1] - q[1], L = Math.hypot(dx, dy) || 1, X = p[0] - dy / L * d * 10, Y = p[1] + dx / L * d * 10; o.push(X - px, Y - py); px = X; py = Y; });
  return o;
}
// Streets with no lane count on record get one from the surveyed curbs: take off a parking lane each side, divide by a lane.
function lanes(t, l) {
  const E = t.edges || (t.edges = (() => { const o = []; for (const poly of t.l.road || []) for (const r of poly) { const P = []; let a = r[0], b = r[1]; P.push([a, b]); for (let i = 2; i < r.length; i += 2) { a += r[i]; b += r[i + 1]; P.push([a, b]); } for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], T = TS * 10; if ((p[0] <= 0 && q[0] <= 0) || (p[0] >= T && q[0] >= T) || (p[1] <= 0 && q[1] <= 0) || (p[1] >= T && q[1] >= T)) continue; o.push([p[0] / 10, p[1] / 10, q[0] / 10, q[1] / 10]); } } return o; })());
  const W = []; let a = l[4] / 10, b = l[5] / 10; for (let i = 6; i < l.length; i += 2) {
    const dx = l[i] / 10, dy = l[i + 1] / 10, D = Math.hypot(dx, dy), nx = -dy / D, ny = dx / D; if (D > 8) for (let k = Math.min(3, D / 16 | 0) + 1, j = 1; j <= k; j++) {
      const X = a + dx * j / (k + 1), Y = b + dy * j / (k + 1); let u = 99, v = 99;
      for (const e of E) { const ex = e[2] - e[0], ey = e[3] - e[1], c = nx * ey - ny * ex; if (Math.abs(c) < 1e-6) continue; const s = ((e[0] - X) * ny - (e[1] - Y) * nx) / -c; if (s < 0 || s > 1) continue; const h = ((e[0] - X) * ey - (e[1] - Y) * ex) / c; if (h > 0) u = Math.min(u, h); else v = Math.min(v, -h); }
      if (u < 16 && v < 16) W.push([u + v, (u - v) / 2]);
    } a += dx; b += dy; }
  if (!W.length) return [1, 0]; W.sort((p, q) => p[0] - q[0]); const [w, c] = W[W.length >> 1], n = l[3] ? Math.round((w - 4.9) / 3.25) : w < 9.5 ? 1 : 2 * Math.max(1, Math.round((w - 4.9) / 6.5)); return [Math.max(1, Math.min(n, 6)), Math.abs(c) < 4 ? c : 0];
}
function marks(x, t, L, line, P) {
  P = P || { w: 'rgba(236,234,226,.85)', y: '#d8a92c', road: COL.road, z: 'rgba(232,230,222,.9)' }; x.lineCap = 'butt'; if (P.mask) x.globalCompositeOperation = 'lighter';
  const cross = []; for (const l of L) if (l[0] === 3) { let X = l[4], Y = l[5]; for (let i = 6; i < l.length; i += 2) { X += l[i] / 2; Y += l[i + 1] / 2; } cross.push([X / 10, Y / 10]); }
  for (let l of L) {
    if (l[0] !== 4) continue;
    let n = l[2]; const ow = l[3]; if (!n) { const g = t.guess || (t.guess = new Map()); if (!g.has(l)) g.set(l, lanes(t, l)); const q = g.get(l); n = q[0]; if (n > 1 && q[1]) l = offset(l, q[1]); }
    if (ow) { for (let i = 1; i < n; i++) line(offset(l, (i - n / 2) * 3.2), .13, P.w, [3, 9]); }
    else if (n > 1) { for (const s of [-.14, .14]) line(offset(l, s), .11, P.y); const h = n >> 1; for (let i = 1; i < h; i++) for (const s of [-1, 1]) line(offset(l, s * i * 3.2), .13, P.w, [3, 9]); }
  }
  // blank the intersection side of each crosswalk, then lay the zebra bars
  if (P.mask) x.globalCompositeOperation = 'multiply'; for (const l of L) if (l[0] === 3) line(l, 4.4, P.road);
  if (P.mask) x.globalCompositeOperation = 'lighter'; for (const l of L) if (l[0] === 3) line(l, 3, P.z || P.w, [.6, .6]);
}
