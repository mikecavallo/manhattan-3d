// "View from this window": stand at any floor of any building, see what it looks out on and when the sun comes in.
// Everything is measured against the model itself: surveyed building heights, no trees, no curtains.
import * as THREE from './lib/three.module.js';
import { U } from './materials.js';

const LAT = 40.7706 * Math.PI / 180, LON = -73.979, TS = 512, R0 = 2600;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const WIND = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
export const facing = (nx, ny) => WIND[Math.round(((Math.atan2(nx, ny) * 180 / Math.PI + 360) % 360) / 45) % 8];

// Sun position for a day of the year and a clock hour in New York.
export function sunAt(doy, clock, dst) {
  const g = 2 * Math.PI / 365 * (doy - 1 + (clock - 12) / 24), eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
  const dec = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
  const H = ((clock - (dst ? 1 : 0)) * 60 + eq + 4 * LON + 300 - 720) / 4 * Math.PI / 180, alt = Math.asin(Math.sin(LAT) * Math.sin(dec) + Math.cos(LAT) * Math.cos(dec) * Math.cos(H)), az = Math.atan2(-Math.cos(dec) * Math.sin(H), Math.sin(dec) * Math.cos(LAT) - Math.cos(dec) * Math.sin(LAT) * Math.cos(H));
  return [Math.sin(az) * Math.cos(alt), Math.cos(az) * Math.cos(alt), Math.sin(alt)]; // east, north, up
}
const DAYS = [['Dec 21', 355, 0], ['Mar 20', 79, 1], ['Jun 21', 172, 1]];
const clockT = h => { const m = Math.round(h * 60), a = Math.floor(m / 60), b = m % 60; return ((a + 11) % 12 + 1) + (b ? ':' + String(b).padStart(2, '0') : '') + (a < 12 ? ' am' : ' pm'); };
export const hoursT = m => m < 10 ? 'none' : (m >= 60 ? Math.floor(m / 60) + ' h' : '') + (m % 60 ? (m >= 60 ? ' ' : '') + m % 60 + ' min' : '');

export function makeWindows({ tiles, height, askTops, labels, parks }) {
  let wm = null; const loadMap = async () => { if (wm) return; const r = await fetch('data/water.png'), b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d'); x.drawImage(b, 0, 0); const d = x.getImageData(0, 0, b.width, b.height).data; wm = { w: b.width, h: b.height, d }; };
  const X0 = -15 * TS, Y1 = -23 * TS + 49 * TS, region = (x, y) => { const a = Math.floor((x - X0) / 40), b = Math.floor((Y1 - y) / 40); return !wm || a < 0 || b < 0 || a >= wm.w || b >= wm.h ? 0 : Math.round(wm.d[(b * wm.w + a) * 4] / 40); };
  let lt = null, lk = '';
  function top(x, y) { // highest thing at a point, metres
    const i = Math.floor(x / TS), j = Math.floor(y / TS), k = i * 4096 + j; if (k !== lk) { lk = k; lt = tiles.get(i + '_' + j); } const t = lt; if (!t) return 0; const u = x - i * TS, v = y - j * TS;
    if (t.roof) { const h = t.roof[(v | 0) * TS + (u | 0)] * .05; if (h) return h; } else if (t.tops) { const h = t.tops[(v >> 1) * 256 + (u >> 1)] * .05; if (h) return h; }
    return 0;
  }
  const clear = (p, n, d, far) => { // is the straight line from the window in direction d open?
    let s = 2.4; while (s < far) { const z = p[2] + d[2] * s; if (z > 545) return true; const x = p[0] + d[0] * s, y = p[1] + d[1] * s; if ((d[0] * n[0] + d[1] * n[1]) * s > 1.4 && top(x, y) > z) return false; s += s < 60 ? 1 : s < 400 ? 2 : 4; } return true; };
  // All the walls of a building at height z, as places to stand: [x, y, nx, ny, width]
  function stops(t, b, z) {
    lk = ''; const m = t.near || t.far, g = m.geometry, P = g.attributes.position.array, B = g.attributes.aB.array, I = g.index.array, S = [];
    for (let i = 0; i < I.length; i += 3) {
      if (B[I[i]] !== b) continue; const v = [0, 1, 2].map(k => I[i + k] * 3), ys = v.map(k => P[k + 1]); if (Math.min(...ys) > z || Math.max(...ys) < z) continue;
      const ax = P[v[1]] - P[v[0]], ay = ys[1] - ys[0], az = P[v[1] + 2] - P[v[0] + 2], bx = P[v[2]] - P[v[0]], by = ys[2] - ys[0], bz = P[v[2] + 2] - P[v[0] + 2]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz); if (l < 1e-6 || Math.abs(ny / l) > .3) continue; const h = Math.hypot(nx, nz); nx /= h; nz /= h;
      const c = []; for (let k = 0; k < 3; k++) { const a = v[k], e = v[(k + 1) % 3], ya = P[a + 1], ye = P[e + 1]; if ((ya > z) === (ye > z)) continue; const f = (z - ya) / (ye - ya); c.push([P[a] + (P[e] - P[a]) * f, -(P[a + 2] + (P[e + 2] - P[a + 2]) * f)]); } if (c.length < 2) continue;
      const n = [nx, -nz], tx = -n[1], ty = n[0], off = c[0][0] * n[0] + c[0][1] * n[1], a0 = c[0][0] * tx + c[0][1] * ty, a1 = c[1][0] * tx + c[1][1] * ty; let q = S.find(s => s.n[0] * n[0] + s.n[1] * n[1] > .985 && Math.abs(s.off - off) < .7 && Math.min(a0, a1) < s.hi + 1.5 && Math.max(a0, a1) > s.lo - 1.5);
      if (!q) S.push(q = { n, off, lo: 1e9, hi: -1e9 }); q.lo = Math.min(q.lo, a0, a1); q.hi = Math.max(q.hi, a0, a1);
    }
    const out = []; for (const s of S) { const w = s.hi - s.lo; if (w < 2.2) continue; const k = clamp(Math.round(w / 14), 1, 6); for (let i = 0; i < k; i++) { const a = s.lo + w * (i + .5) / k, x = t.x0 + s.n[0] * s.off - s.n[1] * a, y = t.y0 + s.n[1] * s.off + s.n[0] * a; if (top(x + s.n[0] * 2.6, y + s.n[1] * 2.6) > z + .4) continue; out.push([x, y, s.n[0], s.n[1], w]); } }
    out.sort((a, b) => Math.atan2(a[2], a[3]) - Math.atan2(b[2], b[3]) || a[0] - b[0]); return out;
  }
  // Ground, water and skyline visible through the window
  function look(p, n) {
    const c = [0, 0, 0, 0, 0, 0], A = Math.atan2(n[0], n[1]); let sky = 0, N = 0, far = 0, near = 1e9;
    for (let a = -84; a <= 84; a += 3) {
      const h = A + a * Math.PI / 180, dx = Math.sin(h), dy = Math.cos(h), k = Math.cos(a * Math.PI / 180), hit = [0, 0, 0, 0, 0, 0]; let m = -9; 
      for (let s = 3; s < 5200; s += s < 120 ? 2 : s < 700 ? 5 : 20) { const x = p[0] + dx * s, y = p[1] + dy * s; if (k * s < 1.4) continue; const g = height(x, y), z = top(x, y); if (!z && (g - p[2]) / s > m) { hit[region(x, y)] += s; } const e = ((z || g) - p[2]) / s; if (e > m) { m = e; if (s > 30 && s > far && (z || s < 2500)) far = s; if (Math.abs(a) < 12 && z > p[2] && s < near) near = s; } }
      hit.forEach((v, i) => { if (i && v > (i === 5 ? 60 : 160)) c[i]++; }); sky += (1 - Math.max(0, m) / Math.hypot(1, m)) * k; N += k;
    }
    const sees = []; const add = (q, s) => sees.push([q, s]);
    for (const l of labels()) { if (l[4]) continue; const dx = l[1] - p[0], dy = l[2] - p[1], D = Math.hypot(dx, dy); if (D < 90 || D > 9000 || dx * n[0] + dy * n[1] < D * .1) continue; const z = height(l[1], l[2]) + l[3] * .93, d = [dx / D, dy / D, (z - p[2]) / D]; const L = Math.max(10, D - Math.min(60, D * .2)); if (clear(p, n, d, L)) add(l[0], l[3] / D * 40 + (l[3] > 180 ? 6 : 2)); }
    for (const [q, x, y, h] of [['Brooklyn Bridge', -1624, -7000, 84], ['Manhattan Bridge', -1118, -6800, 100], ['Williamsburg Bridge', 231, -6222, 95], ['Queensboro Bridge', 1875, -1502, 105], ['George Washington Bridge', 2680, 9048, 180]]) { const dx = x - p[0], dy = y - p[1], D = Math.hypot(dx, dy); if (D < 9000 && dx * n[0] + dy * n[1] > D * .1 && clear(p, n, [dx / D, dy / D, (h * .9 - p[2]) / D], D - 60)) add(q, 5); }
    [0, 'the Hudson River', 'the East River', 'the Harlem River', 'New York Harbor', 'Central Park'].forEach((q, i) => { if (i && c[i] > 1) add(q, 7 + c[i]); });
    for (const k of parks()) { if (k[0] === 'Central Park' || k[3] < 60 || /Playground|Parkway/.test(k[0])) continue; const dx = k[1] - p[0], dy = k[2] - p[1], D = Math.hypot(dx, dy); if (D < 20 || D > 700 || dx * n[0] + dy * n[1] < D * .15) continue; const z = height(k[1], k[2]) + 2; if (clear(p, n, [dx / D, dy / D, (z - p[2]) / D], D)) add(k[0], 4 - D / 400); }
    sees.sort((a, b) => b[1] - a[1]); return { sees: [...new Set(sees.map(s => s[0]))], sky: sky / N, far, near };
  }
  function sun(p, n) {
    return DAYS.map(([name, doy, dst]) => { const on = []; for (let h = 5; h < 21; h += 1 / 6) { const d = sunAt(doy, h + 1 / 12, dst); if (d[2] < .017 || d[0] * n[0] + d[1] * n[1] < .06) continue; const L = Math.hypot(d[0], d[1]); if (clear(p, n, [d[0] / L, d[1] / L, d[2] / L], R0)) on.push(h); }
      const runs = []; for (const h of on) { const r = runs[runs.length - 1]; if (r && h - r[1] < .02) r[1] = h + 1 / 6; else runs.push([h, h + 1 / 6]); } return { name, min: on.length * 10, num: runs, runs: runs.filter(r => r[1] - r[0] > .3 || runs.length < 2).slice(0, 3).map(r => clockT(r[0]) + ' to ' + clockT(r[1])) }; });
  }
  return { stops, look, sun, top, region, load: (x, y) => Promise.all([loadMap(), askTops(x, y, R0)]), DAYS };
}
