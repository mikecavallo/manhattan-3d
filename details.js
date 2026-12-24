// Things that stick out of street fronts: brownstone stoops, tenement fire escapes, lobby doors and canopies.
// Which buildings get them follows city records (age, class, height). Their exact position on the facade is a guess.
import * as THREE from './lib/three.module.js';
import { lmOf } from './landmarks.js';

const FIX = .012; // tiny lamp value: keeps the part's own colour instead of the building's

export function makeDetails({ pool, merge, box, cyl, sph, mat, touch, height, forTiles }) {
  const W = 0xffffff, slope = (w, t, L, a, x, y, z) => new THREE.BoxGeometry(L, t, w).rotateZ(a).translate(x, y, z);
  // fire escape landing: slatted floor, brackets, railing
  const PW = 3.3, PD = 1.02, land = [[box(PW, .05, .05, 0, 0, PD), W], [box(PW, .05, .05, 0, 0, .06), W], [box(.05, .05, PD, -PW / 2, 0, PD / 2), W], [box(.05, .05, PD, PW / 2, 0, PD / 2), W]];
  for (let i = 0; i < 9; i++) land.push([box(PW, .022, .055, 0, .01, .12 + i * .105), W]);
  for (const y of [.48, .92]) land.push([box(PW, .035, .035, 0, y, PD), W], [box(.035, .035, PD, -PW / 2, y, PD / 2), W], [box(.035, .035, PD, PW / 2, y, PD / 2), W]);
  for (let i = 0; i <= 14; i++) land.push([box(i % 7 ? .016 : .04, .92, i % 7 ? .016 : .04, -PW / 2 + PW * i / 14, 0, PD), W]);
  for (const s of [-1, 1]) for (let i = 1; i < 4; i++) land.push([box(.016, .92, .016, s * PW / 2, 0, PD * i / 4), W]);
  for (const s of [-1, 1]) land.push([new THREE.BoxGeometry(.04, .04, 1.25).rotateX(.62).translate(s * 1.3, -.36, .5), W]);
  // stair to the next landing, drawn one unit tall and stretched to the floor height
  const run = 2.15, ang = Math.atan2(1, run), len = Math.hypot(1, run), stair = [];
  for (const z of [.36, .88]) stair.push([slope(.035, .05, len, ang, 0, .5, z), W], [slope(.02, .012, len, ang, 0, .76, z), W]);
  for (let i = 1; i < 10; i++) stair.push([box(.20, .008, .52, -run / 2 + run * i / 10, i / 10, .62), W]);
  const drop = [-.2, .2].map(x => [box(.035, 2.5, .035, x, -2.5, PD - .06), W]); for (let i = 0; i < 8; i++) drop.push([box(.4, .025, .025, 0, -2.4 + i * .3, PD - .06), W]);
  const N = touch ? 160 : 520, fe = [pool(merge(land), mat, N), pool(merge(stair), mat, N), pool(merge(drop), mat, touch ? 50 : 160)];

  // stoop: steps, cheek walls, iron rails, and the raised front door
  const st = [], H = 1.38, n = 8, R = 2.5; for (let i = 0; i < n; i++) st.push([box(1.5, H * (n - i) / n, R / n + .01, 0, 0, .55 + R * (i + .5) / n), W]);
  st.push([box(1.5, H, .56, 0, 0, .28), W]);
  for (const s of [-1, 1]) {
    st.push([box(.17, H + .16, .6, s * .83, 0, .3), W]); const a = Math.atan2(H, R), L = Math.hypot(H, R);
    st.push([new THREE.BoxGeometry(.17, .62, L).rotateX(a).translate(s * .83, H / 2 - .16, .55 + R / 2), W], [box(.26, .95, .26, s * .83, 0, .55 + R + .05), W], [box(.32, .08, .32, s * .83, .95, .55 + R + .05), W]);
    st.push([new THREE.BoxGeometry(.035, .035, L).rotateX(a).translate(s * .83, H / 2 + .92, .55 + R / 2), 0x17181a, FIX]);
    for (let i = 0; i < 9; i++) st.push([box(.02, .78, .02, s * .83, H * (1 - (i + .5) / 9) + .14, .55 + R * (i + .5) / 9), 0x17181a, FIX]);
  }
  const door = (w, h, y, leaf) => [[box(.20, h + .1, .24, -w / 2 - .1, y, .1), W], [box(.20, h + .1, .24, w / 2 + .1, y, .1), W], [box(w + .62, .26, .36, 0, y + h + .1, .14), W], [box(w + .82, .09, .5, 0, y + h + .36, .18), W],
    [box(w, h + .1, .06, 0, y, .03), 0x0d0f11, FIX], ...[-1, 1].flatMap(s => [[box(w / 2 - .03, h - .52, .06, s * w / 4, y, .07), leaf, FIX], [box(w / 2 - .30, h * .36, .02, s * w / 4, y + h * .38, .105), 0x23303a, FIX], [box(w / 2 - .30, h * .14, .02, s * w / 4, y + h * .12, .105), leaf, FIX], [sph(.028, s * .07, y + h * .40, .13, 6), 0xb08d3a, FIX]]), [box(w - .06, .36, .03, 0, y + h - .42, .07), 0x2b3a45, FIX]];
  const stoops = [0x3a1f14, 0x15171a].map(c => pool(merge([...st, ...door(1.25, 2.55, H, c)]), mat, touch ? 60 : 200));
  const lobby = pool(merge([...door(1.9, 2.65, .1, 0x1b1c1e), [box(2.7, .1, .55, 0, 0, .28), W]]), mat, touch ? 80 : 260);
  const cv = [[box(2.5, .1, 3.5, 0, 2.95, 1.8), W], [box(2.5, .34, .05, 0, 2.66, 3.53), W], [box(.05, .34, 3.5, -1.23, 2.66, 1.8), W], [box(.05, .34, 3.5, 1.23, 2.66, 1.8), W], [cyl(.03, .03, 2.7, -1.12, 0, 3.4, 6), 0xc9b26a, FIX], [cyl(.03, .03, 2.7, 1.12, 0, 3.4, 6), 0xc9b26a, FIX]];
  const canopy = pool(merge(cv), mat, touch ? 40 : 120);
  const all = [...fe, ...stoops, lobby, canopy]; for (const p of all) p.setColorAt(0, new THREE.Color(1, 1, 1));

  // decide once per tile, reuse while the viewer moves around
  function plan(t) {
    const F = t.fronts, S = t.s || [], out = [], seen = new Map(), near = (x, y, r) => S.some(s => Math.hypot(s[2] / 10 - x, s[3] / 10 - y) < s[5] / 20 + r);
    for (let i = 0; i < F.length; i += 8) { const b = F[i]; (seen.get(b) || seen.set(b, []).get(b)).push(i); }
    for (const [b, L] of seen) {
      if (lmOf(t.b[b])) continue; // hand-built landmarks bring their own doors
      const r = t.b[b], s = r[9], cl = String(r[3] || ''), y = r[4], fl = r[5], seed = ((r[0] || b * 7919) * .61803) % 1, h2 = seed * 13.7 % 1, h3 = seed * 31.3 % 1, gf = Math.max(r[12] / 100, 3.7);
      L.sort((p, q) => F[q + 5] - F[p + 5]); let i = L.find(j => F[j + 5] < 19) ?? L[0]; const w = F[i + 5], x = F[i + 1], z = F[i + 2], nx = F[i + 3], ny = F[i + 4], top = F[i + 7] - F[i + 6], a = Math.atan2(nx, -ny), tx = -ny, ty = nx;
      const put = (k, o, dy, ys) => out.push([k, x + tx * o, z + ty * o, a, r[8] / 10 + dy, ys || 1, r[10], h2]);
      if ((s === 0 || s === 8) && (y < 1930) && fl >= 4 && fl <= 7 && /^[CS]/.test(cl) && w > 5.2 && w < 19 && h3 < .74 && top > 11) for (let f = 1; f < fl && gf + (f + .16) * r[12] / 100 < top + .5; f++) { const yy = gf + (f - 1) * r[12] / 100 + .13 * r[12] / 100; put(0, 0, yy); if (f < fl - 1) put(1, f % 2 ? .12 : -.12, yy + .03, (f % 2 ? 1 : -1) * r[12] / 100); if (f === 1) put(2, 1, yy); }
      if (s === 1 && w > 4.6 && w < 10 && y < 1935 && /^[ABCS]/.test(cl)) { const o = (h3 < .5 ? -1 : 1) * (w / 2 - 1.35); if (!near(x + tx * o, z + ty * o, 1.4)) out.push([h2 < .55 ? 3 : 4, x + tx * o, z + ty * o, a, null, 1, r[10], h2]); }
      else if (s !== 8 && s !== 3 && s !== 11 && r[7] > 60 && w > 5) { const o = w > 14 ? 0 : (h3 < .5 ? -1 : 1) * (w / 2 - 1.6); if (!near(x + tx * o, z + ty * o, 1.5)) { out.push([5, x + tx * o, z + ty * o, a, null, 1, r[10], h2]); if (r[6] >= 40 && /^[DR]/.test(cl) && y < 1990 && h3 < .7) out.push([6, x + tx * o, z + ty * o, a, null, 1, 0, h2]); } }
    }
    return out;
  }
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), IRON = [0x1c1d1f, 0x1c1d1f, 0x24372d, 0x5a2a1e, 0x6f7472, 0x3b2a22], CAN = [0x17352a, 0x4a1420, 0x15203a, 0x18181a];
  return function refresh(px, py, low) {
    const R = low ? (touch ? 90 : 190) : 0, L = [];
    if (low) forTiles(px, py, R, t => { if (!t.fronts) return; const P = t.plan || (t.plan = plan(t)); for (const o of P) { const dx = t.x0 + o[1] - px, dy = t.y0 + o[2] - py, d = dx * dx + dy * dy; if (d < R * R) L.push([d, o, t.x0 + o[1], t.y0 + o[2]]); } });
    L.sort((a, b) => a[0] - b[0]); const k = all.map(() => 0);
    for (const [, o, x, y] of L) {
      const m = all[o[0]]; if (k[o[0]] >= m.instanceMatrix.count) continue;
      e.set(0, o[3], 0); q.setFromEuler(e); const flip = o[5] < 0; M.compose(p.set(x, o[4] === null ? height(x, y) - .04 : o[4], -y), q, s.set(1, Math.abs(o[5]), 1)); if (flip) { e.set(0, o[3] + Math.PI, 0); q.setFromEuler(e); p.x += Math.sin(o[3]) * 1.24; p.z += Math.cos(o[3]) * 1.24; M.compose(p, q, s); }
      m.setMatrixAt(k[o[0]], M); if (o[0] < 3) c.set(IRON[o[7] * 6 | 0]); else if (o[0] === 6) c.set(CAN[o[7] * 4 | 0]); else { c.set(o[6]); if (o[0] === 5) c.lerp(new THREE.Color(.5, .46, .38), .6); }
      m.setColorAt(k[o[0]]++, c);
    }
    all.forEach((m, i) => { m.count = k[i]; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; });
  };
}
