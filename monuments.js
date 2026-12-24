// Hand-built landmark geometry. `at` is the landmark's centre in city metres and the bearing of its long axis;
// `drop(z, x, y, area)` says which parts of the city's own massing model to leave out (true) or cut down to a height (number).
// `solid` lists the parts you cannot walk through that lie outside the surveyed footprint, as [x0, x1, y0, y1].
// Dimensions come from the city's 3D survey where it has them, otherwise from published figures; ornament is simplified.
import { Kit, M, opening, circle, rect } from './kit.js';
export { Kit };

const LIME = 0xcdc1aa, WHITE = 0xe9e9e6, GOLD = 0xf0b848, STEEL = 0xd4d8db, BRONZE = 0x6b5238, DARK = 0x1a1c1e, GLASS = 0x2a343b, VERD = 0x7fb39e;
const lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2, clamp01 = t => Math.max(0, Math.min(1, t));
const pinnacle = (k, x, y, z, w, h, col, mat = M.stone) => { k.box(x - w / 2, x + w / 2, y - w / 2, y + w / 2, z, z + h * .42, mat, col); k.lathe(x, y, [[w * .78, z + h * .42], [w * .5, z + h * .5], [.03, z + h]], 4, mat, col, { off: .5, flat: 1, open: 1 }); };
const CORNICE = s => [[0, 0], [.12 * s, .05 * s], [.12 * s, .35 * s], [.3 * s, .45 * s], [.75 * s, .8 * s], [.8 * s, 1.1 * s], [0, 1.2 * s]];
const line = (n, a, b, f) => { for (let i = 0; i < n; i++) f(lerp(a, b, n > 1 ? i / (n - 1) : .5), i); };

// Steel eagle head, looking outward along -y.
function eagle(k, s) {
  k.at(0, 0, 0, 0, () => { const R = [[0, .85, .75, 0], [-1.1, .75, .7, .1], [-2.0, .62, .62, .25], [-2.7, .5, .5, .3], [-3.3, .22, .22, .12], [-3.6, .03, .05, -.12]].map(([y, w, h, z]) => Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU; return [Math.cos(a) * w, y, z + Math.sin(a) * h]; })); k.grid(R, M.steel, STEEL); if (!k.far) for (const d of [-1, 1]) k.slab([[0, -.5], [2.4, -.1], [2.7, .55], [1.8, .75], [0, .5]].map(p => [p[0] * d, p[1]]).sort((a, b) => 0), -.35, .25, M.steel, STEEL); }, s);
}

const MON = {};

/* ---------- Midtown towers ---------- */
MON[1015862] = { at: [-541, -2452, -28.9], drop: z => z > 319.6, make(k) { // Empire State Building: 86th floor deck, mooring mast, antenna
  const S = M.stone, ALU = 0xb2b6b8, X = .3, Y = -1.1;
  k.at(X, Y, 0, 0, () => {
    k.box(-13.2, 13.2, -9.9, 9.9, 319.4, 324.6, S, LIME); k.box(-10.3, 10.3, -8.7, 8.7, 324.6, 330.4, S, LIME); k.box(-9.2, 9.2, -7.6, 7.6, 330.4, 333.2, M.white, ALU);
    if (!k.far) { line(24, -20.6, 20.6, x => { for (const y of [-12.6, 12.6]) k.box(x - .05, x + .05, y - .05, y + .05, 319.4, 322.2, M.white, 0x777b7e); }); for (const z of [320.6, 321.4, 322.2]) for (const y of [-12.6, 12.6]) k.box(-20.6, 20.6, y - .04, y + .04, z - .04, z + .04, M.white, 0x777b7e); }
    for (const [r, w] of [[0, 12], [90, 9.4], [180, 12], [-90, 9.4]]) k.at(0, 0, 0, r, () => { const d = r % 180 ? 10.32 : 8.72; line(5, -w * .4, w * .4, x => k.box(x - .8, x + .8, -d - .02, -d + .2, 325.4, 329.4, M.glass, GLASS)); });
    k.lathe(0, 0, [[7.6, 333.2], [7.4, 337.5], [6.6, 337.9], [6.3, 341]], 16, M.white, ALU);
    k.lathe(0, 0, [[5.35, 341], [5.2, 366.5]], 24, M.white, ALU, { open: 1 });
    for (let r = 0; r < 4; r++) k.at(0, 0, 0, r * 90, () => { for (const x of [-1.15, 0, 1.15]) k.box(x - .46, x + .46, -5.42, -4.6, 342, 365.6, M.crown, 0x9fb4c0); for (const x of [-1.75, -.58, .58, 1.75]) k.box(x - .11, x + .11, -5.62, -4.8, 340.5, 366.8, M.steel, STEEL); }); // lit strips on the four sides
    for (let r = 0; r < 4; r++) k.at(0, 0, 0, 45 + r * 90, () => { k.at(0, 0, 0, 90, () => { k.slab([[4.6, 333.2], [8.6, 333.2], [8.3, 340], [7.5, 341.5], [7.2, 352], [6.4, 354], [6.2, 363], [5.4, 367.5], [4.6, 367.5]], -.95, .95, M.white, 0xc3c7c9, { back: 1 }); }); });
    k.lathe(0, 0, [[5.9, 366.5], [6.0, 367.6], [5.4, 368], [5.2, 369.2]], 24, M.white, ALU); k.lathe(0, 0, [[4.9, 369.2], [4.9, 372.6]], 24, M.crown, 0xaebdc6, { open: 1 }); k.lathe(0, 0, [[5.3, 372.6], [5.3, 373.6], [4.6, 374.6], [3.9, 376.6], [2.9, 379], [2.1, 381]], 24, M.white, ALU, { soft: 0 });
    k.lathe(0, 0, [[1.9, 381], [1.8, 388], [1.35, 388.4], [1.3, 401], [1.7, 401.2], [1.7, 402.2], [.95, 402.6], [.85, 418], [1.1, 418.2], [1.1, 419], [.5, 419.4], [.42, 434], [.12, 434.4], [.08, 443.2]], 10, M.white, 0x9a9da0);
    if (!k.far) for (let z = 384; z < 418; z += 3.4) k.lathe(0, 0, [[2.2, z], [2.2, z + .25]], 8, M.white, 0x8a8d90);
    k.ball(0, 0, 443.3, .35, M.lamp, 0xff2a1a, 6);
  });
  k.at(65, -1.2, 0, 90, () => { // Fifth Avenue entrance
    k.slab([[-9.5, 0], [9.5, 0], [9.5, 23.5], [-9.5, 23.5]], -1.1, 0, S, LIME, { holes: [-5.4, 0, 5.4].map(x => opening(x - 1.9, x + 1.9, .1, 17.5, 'f')) });
    for (const x of [-5.4, 0, 5.4]) { k.box(x - 1.9, x + 1.9, -.25, 0, 0, 17.5, M.glass, 0x39444b); for (const u of [-.65, .65]) k.box(x + u - .09, x + u + .09, -.42, -.2, 0, 17.5, M.steel, STEEL); }
    for (const x of [-8.3, -2.7, 2.7, 8.3]) { k.box(x - .8, x + .8, -1.75, -1.1, 0, 21.5, S, LIME); k.at(x, -1.5, 21.6, 0, () => k.lathe(0, 0, [[.6, 0], [.75, 1], [.35, 1.9]], 6, S, LIME)); }
    k.box(-7.6, 7.6, -1.95, -1.1, 18.6, 20.9, S, LIME, 1); k.at(0, -1.96, 19.2, 0, () => k.text('EMPIRE STATE', 1.15, .16, M.gold, GOLD));
  });
} };

MON[1036156] = { at: [327.75, -2098.23, -29.1], drop: z => z > 204.6, make(k) { // Chrysler Building crown
  const BR = 0xd8d5cd, d = [12.6, 11.4, 9.7, 7.8, 5.6, 3.6, 2.0], w = [10.3, 9.7, 8.4, 6.7, 4.7, 3.0, 1.6], s = [221.5, 229, 237, 245, 253, 261, 269], a = [240.6, 247.2, 253.9, 260.4, 266.6, 274, 282.4], bw = 7.9, bs = 219, bh = 14.6, N = k.far ? 10 : 20;
  const arc = (i, n, g = 0) => Array.from({ length: n + 1 }, (_, j) => { const t = Math.PI * j / n; return [Math.cos(t) * (w[i] - g), s[i] + Math.sin(t) * (a[i] - s[i] - g)]; });
  k.box(-w[0], w[0], -w[0], w[0], 204, 228, M.brick, BR);
  for (let r = 0; r < 4; r++) k.at(0, 0, 0, r * 90, () => {
    for (let i = 0; i < 7; i++) {
      const A = arc(i, N), D = d[i], z0 = i ? s[i] - 6 : 204;
      k.grid([A.map(p => [p[0], 0, p[1]]), A.map(p => [p[0], -D, p[1]])].map(q => q), M.steel, STEEL, { closed: false }); // vault
      if (i) for (const e of [-1, 1]) k.face(e > 0 ? [[w[i], -D, z0], [w[i], 0, z0], [w[i], 0, s[i]], [w[i], -D, s[i]]] : [[-w[i], 0, z0], [-w[i], -D, z0], [-w[i], -D, s[i]], [-w[i], 0, s[i]]], M.steel, STEEL);
      else for (const e of [-1, 1]) k.walls(e > 0 ? [[w[0], -D], [w[0], 0]] : [[-w[0], 0], [-w[0], -D]], 204, s[0], { open: 1 });
      // sunburst face: thin wedges tilted left and right so the ribs catch the light
      const n = N, inner = i ? arc(i, n).map(p => [p[0] * .42, lerp(s[i] - 3, p[1], .42)]) : null, y = -D;
      if (i) { k.sheet([[-w[i], z0], [w[i], z0], ...A.slice(1, -1), [-w[i], s[i]]].map(p => p), [], (x, z) => [x, y + .02, z], M.steel, 0xaeb3b7); }
      else { k.wallShape([[-bw, 204], [bw, 204], [bw, bs], ...Array.from({ length: 11 }, (_, j) => { const t = Math.PI * (j + 1) / 12; return [Math.cos(t) * bw, bs + Math.sin(t) * bh]; }), [-bw, bs]], y - .12, {}); k.slab([[-w[0], 204], [w[0], 204], ...A], y, y + .3, M.steel, 0xbfc4c8, { rim: false }); }
      const m = i ? (i < 3 ? 18 : i < 5 ? 14 : 10) : 22, O = arc(i, m), base = i ? (j => { const t = Math.PI * j / m; return [Math.cos(t) * w[i - 1] * .98, s[i - 1] + Math.sin(t) * (a[i - 1] - s[i - 1])]; }) : (j => { const t = Math.PI * j / m; return [Math.cos(t) * (bw + .1), bs + Math.sin(t) * (bh + .1)]; });
      for (let j = 0; j < m; j++) { const p = O[j], q = O[j + 1], b = base(j), c = base(j + 1); if (i && Math.min(b[1], c[1]) > Math.max(p[1], q[1])) continue; const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], md = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2]; k.face([[b[0], y - .05, b[1]], [p[0], y - .05, p[1]], [mid[0], y - .28, mid[1]], [md[0], y - .28, md[1]]], M.steel, STEEL); k.face([[md[0], y - .28, md[1]], [mid[0], y - .28, mid[1]], [q[0], y - .05, q[1]], [c[0], y - .05, c[1]]], M.steel, STEEL); }
      // triangular windows between this arch and the one below
      const K = [8, 7, 6, 5, 3, 3, 1][i], sp = [.105, .098, .1, .115, .15, .16, 0][i], hw = [1.35, 1.4, 1.35, 1.25, 1.1, .8, .45][i]; for (let j = 0; j < K; j++) {
        const u = Math.PI * (.5 + (j - (K - 1) / 2) * sp), I = i ? [Math.cos(u) * w[i - 1], s[i - 1] + Math.sin(u) * (a[i - 1] - s[i - 1])] : [Math.cos(u) * bw, bs + Math.sin(u) * bh], E = [Math.cos(u) * w[i], s[i] + Math.sin(u) * (a[i] - s[i])], L = Math.hypot(E[0] - I[0], E[1] - I[1]) || 1, n = [(E[0] - I[0]) / L, (E[1] - I[1]) / L], b0 = [I[0] + n[0] * L * .2, I[1] + n[1] * L * .2], h = L * .56;
        const tri = (q, yy, m, c) => k.face([[b0[0] + n[1] * -hw * q - n[0] * (q - 1) * .5, yy, b0[1] + n[0] * hw * q - n[1] * (q - 1) * .5], [b0[0] + n[1] * hw * q - n[0] * (q - 1) * .5, yy, b0[1] - n[0] * hw * q - n[1] * (q - 1) * .5], [b0[0] + n[0] * h * q, yy, b0[1] + n[1] * h * q]], m, c); tri(1.28, y - .31, M.steel, 0xf0f2f3); tri(1, y - .36, M.crown, 0x3a4046);
      }
      k.grid([A.map(p => [p[0] * 1.012, y - .45, p[1] + .12]), A.map(p => [p[0] * 1.012, y + .5, p[1] + .12])].reverse(), M.steel, 0xe4e7e9, { closed: false }); k.grid([A.map(p => [p[0] * .972, y - .45, p[1] - .28]), A.map(p => [p[0] * 1.012, y - .45, p[1] + .12])].reverse(), M.steel, 0xe4e7e9, { closed: false });
    }
  });
  for (const [x, y, q] of [[-8.6, -15.7, -30], [8.9, -15.6, 30], [13, -8.8, 60], [13, 8.6, 120], [8.8, 15.8, 150], [-8.6, 15.8, 210], [-12.9, 8.6, 240], [-12.9, -8.8, -60]]) k.at(x, y, 203.4, q, () => eagle(k, 1)); // the eagles at the 61st floor
  k.lathe(0, 0, [[2.3, 277], [1.75, 282], [1.25, 288], [.8, 297], [.4, 307], [.10, 319]], 8, M.steel, 0xe4e7e9, { open: 1 });
} };

MON[1088469] = { at: [-2866, -6387, 14.1], drop: z => z > 430, make(k) { // One World Trade Center: mast and base
  const X = .1, Y = -.8;
  k.at(X, Y, 0, 0, () => {
    k.lathe(0, 0, [[16.5, 417], [16.5, 418.2]], 36, M.white, 0xb9bec2); for (const z of [421, 425, 429.4]) k.lathe(0, 0, [[19.6, z], [19.6, z + .8], [19.2, z + .8]], 40, M.white, 0xc9ced1, { open: 1 });
    k.lathe(0, 0, [[3.2, 409], [3.1, 438], [2.4, 438.4], [2.2, 462], [2.9, 462.4], [2.9, 463.6], [1.8, 464], [1.6, 486], [2.2, 486.4], [2.2, 487.2], [1.25, 487.6], [1.05, 508], [1.6, 508.3], [1.6, 509], [.8, 509.3], [.6, 528], [.35, 528.4], [.25, 538]], 12, M.white, 0xc4c9cc); k.ball(0, 0, 539.5, 1.5, M.lamp, 0xfff4e0, 10);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2; k.rod([Math.cos(a) * 18.8, Math.sin(a) * 18.8, 429], [Math.cos(a) * 2.6, Math.sin(a) * 2.6, 462], .13, M.white, 0xb0b5b8, 4); }
  });
} };

MON[1085630] = { at: [221, -1888, -28.9], make(k) { // MetLife: the roof sign
  for (const [y, r] of [[-21.2, 0], [21.2, 180]]) k.at(-3, y, 236, r, () => k.text('MetLife', 6.4, 1.1, M.lamp, 0xf4f6f8, { d: .8 }));
} };

MON[1036474] = { at: [785, -1343, -28.7], drop: (z, x) => z > 200 || x < -14 && z > 200, make(k) { // Citigroup Center on its four stilts
  const x0 = -41.3, x1 = 6.1, y0 = -33.4, y1 = 10.7, A = 0xc9ccce, W = 0xc4c9cc, Z = 34.8, cy = (y0 + y1) / 2, cx = (x0 + x1) / 2;
  k.walls(rect(x0, x1, y0, y1), Z, 242.3, {});
  const y2 = 7; k.face([[x0, y0, 242.3], [x1, y0, 242.3], [x1, y2, 279.6], [x0, y2, 279.6]], M.white, W); k.face([[x0, y2, 279.6], [x1, y2, 279.6], [x1, y1, 279.6], [x0, y1, 279.6]], M.white, W); k.face([[x1, y1, 242.3], [x0, y1, 242.3], [x0, y1, 279.6], [x1, y1, 279.6]], M.white, W);
  k.face([[x1, y0, 242.3], [x1, y1, 242.3], [x1, y1, 279.6], [x1, y2, 279.6]], M.white, W); k.face([[x0, y1, 242.3], [x0, y0, 242.3], [x0, y2, 279.6], [x0, y1, 279.6]], M.white, W); k.face([[x0, y1, Z], [x1, y1, Z], [x1, y0, Z], [x0, y0, Z]], M.white, 0x8d9194);
  for (const [x, y] of [[cx, y0 + 3.7], [cx, y1 - 3.7], [x0 + 3.7, cy], [x1 - 3.7, cy]]) k.box(x - 3.6, x + 3.6, y - 3.6, y + 3.6, -.6, Z, M.white, A); k.box(cx - 9, cx + 9, cy - 9, cy + 9, -.6, Z, M.white, 0x9ba0a3);
} };

MON[1025451] = { at: [-371, -441, -29.1], make(k) { // Hearst Tower: fluted columns rising past the old roof
  for (const [x, y] of [[-29.4, -29.4], [-29.4, 30.8], [30.6, -26], [30.6, 29], [-29.4, -9], [-29.4, 10], [0, -29.4], [0, 30.9]]) { k.lathe(x, y, [[1.05, 9], [.95, 24.5], [1.3, 25], [1.3, 26]], 10, M.stone, 0xd2c5ab); k.lathe(x, y, [[.8, 26], [1.05, 27.4], [.5, 29]], 8, M.stone, 0xd2c5ab); }
} };

MON[1035769] = { at: [487, -1000, -29.2], drop: (z, x) => z > 100, make(k) { // 550 Madison: broken pediment and tall arch
  const P = 0xc7ab98, x0 = -1.6, x1 = 29.1, y0 = -35.5, y1 = 26, cy = (y0 + y1) / 2, H = y1 - y0, zt = 181, apex = 197.5, r = 5.4;
  k.walls(rect(x0, x1, y0, y1), 0, zt, {}); k.band(rect(x0, x1, y0, y1), zt - 1.2, [[0, 0], [.5, .4], [.5, 1.2]], M.stone, P);
  for (const q of [-90, 90]) k.at(q < 0 ? x0 : x1, cy, 0, q, () => { const zc = apex - .2, h = H / 2, slope = (apex - zt) / h, N = 12, n = Array.from({ length: N + 1 }, (_, i) => { const t = Math.PI * (1 + i / N); return [Math.cos(t) * r, zc + Math.sin(t) * r]; }), top = zt + (h - r) * slope; k.slab([[-h, zt], [h, zt], [r, top], ...n.slice().reverse().filter(p => p[1] < top), [-r, top]], -.02, (x1 - x0) / 2, M.stone, P); });
  k.at(x1, cy, 0, 90, () => { const o = opening(-4.6, 4.6, 0, 26, 'r', 14), s = [-20, -13, 13, 20].map(x => opening(x - 2.2, x + 2.2, 0, 17, 'f')); k.slab([[-H / 2, 0], [H / 2, 0], [H / 2, 36], [-H / 2, 36]], -1.4, 0, M.ashlar, P, { holes: [o, ...s] }); k.face([[-H / 2, -.05, 0], [H / 2, -.05, 0], [H / 2, -.05, 34], [-H / 2, -.05, 34]], M.dark, 0x7a6a5e); k.slab(circle(3, 20, 0, 26.2), -.5, -.1, M.glass, GLASS); });
} };

MON[1088646] = { at: [-2284, -5871, -30.6], drop: () => true, make(k) { // 56 Leonard Street: 57 floors that shift and cantilever
  let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, CON = 0xd4d3ce, F = 3.95; let z = 0;
  k.walls(rect(-20, 20, -15, 14.5), 0, 9, { top: 1 }); z = 9;
  for (let f = 2; f <= 57; f++) {
    const big = f < 10 ? 1 : 0, top = f > 47, h = top ? 5.4 : F; let hx = big ? 17.5 : top ? 11.5 : 13.2, hy = big ? 14 : top ? 11 : 12.2, ox = 2, oy = 0;
    if (big && f > 4) { ox += (R() - .5) * 7; oy += (R() - .5) * 5; } else if (top) { const g = Math.floor((f - 48) / 1); ox += [4.5, -4, 3, -5, 5.5, -2, 4, -4.5, 1, 0][g % 10]; oy += [-3, 3.5, 4, -3.5, 1, -4, 2.5, 0, -2, 0][g % 10]; hx -= g * .25; } 
    const P = rect(ox - hx, ox + hx, oy - hy, oy + hy); k.walls(P, z + .35, z + h, {});
    k.prism(rect(ox - hx - .5, ox + hx + .5, oy - hy - .5, oy + hy + .5), z - .12, z + .35, M.concrete, CON, { bottom: 1 });
    if (!big && !top) { for (const q of [0, 90, 180, -90]) { if (R() < .42) continue; k.at(ox, oy, z, q, () => { const e = q % 180 ? hx : hy, w = q % 180 ? hy : hx, c = (R() - .5) * w * 1.1, b = 3 + R() * 3; k.box(Math.max(-w, c - b), Math.min(w, c + b), -e - 2.1, -e, -.12, .35, M.concrete, CON, 1); if (!k.far) k.box(Math.max(-w, c - b), Math.min(w, c + b), -e - 2.08, -e - 2.02, .35, 1.4, M.mirror, 0xa9bcc4); }); } }
    z += h;
  }
  k.box(-6, 8, -6, 6, z, z + 5, M.concrete, CON);
} };

MON[0] = null;

/* ---------- Beaux-Arts and older ---------- */
const FI = (() => { const P = [[-14.7, -26.9], [6.6, -35.2], [8.2, -35.1], [9.0, -33.6], [8.0, 18.6]]; for (let i = 0; i <= 8; i++) { const a = (-1 + i * 20) * Math.PI / 180; P.push([4.95 + Math.cos(a) * 2.95, 20.2 + Math.sin(a) * 2.95]); } P.push([-15.9, -24.2], [-15.9, -25.8]); return P; })();
MON[1016278] = { at: [-877, -3268, -6.1], drop: () => true, make(k) { // Flatiron Building
  const C = 0xd3c4a8, S = M.stone, off = (P, d) => { const n = P.length; return P.map((p, i) => { const a = P[(i - 1 + n) % n], b = P[(i + 1) % n], f = (u, v) => { const L = Math.hypot(v[0] - u[0], v[1] - u[1]); return [(v[1] - u[1]) / L, -(v[0] - u[0]) / L]; }, A = f(a, p), B = f(p, b), q = 1 + A[0] * B[0] + A[1] * B[1]; return [p[0] + (A[0] + B[0]) / q * d, p[1] + (A[1] + B[1]) / q * d]; }); };
  k.walls(FI, -.8, 84, { wrap: 1 }); k.prism(off(FI, -.6), 83.5, 86.3, S, C);
  k.band(FI, 5.1, CORNICE(.7), S, C); k.band(FI, 17.4, CORNICE(1.1), S, C); k.band(FI, 22.1, CORNICE(.5), S, C); k.band(FI, 65.6, CORNICE(.6), S, C); k.band(FI, 68.9, CORNICE(.9), S, C); k.band(FI, 80.9, CORNICE(.5), S, C);
  k.band(FI, 83, [[0, 0], [.35, .2], [.35, .9], [.7, 1.05], [1.75, 1.5], [1.95, 1.6], [2.0, 2.3], [1.7, 2.5], [0, 2.7]], S, C); // the big cornice
  const n = FI.length; for (let i = 0; i < n; i++) { const a = FI[i], b = FI[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), rot = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, m = Math.floor(L / 1.45); if (L < 2 || k.far) continue; k.at(a[0], a[1], 0, rot, () => { for (let j = 0; j < m; j++) { const x = (j + .5) * L / m; k.box(x - .22, x + .22, -1.6, 0, 83.95, 84.55, S, C, 1); } for (let j = 0; j <= Math.floor(L / 5.5); j++) { const x = j * L / Math.floor(L / 5.5 || 1); k.box(x - .4, x + .4, .3, .95, 86.3, 88, S, C); } for (const [z, t] of [[86.3, .25], [87.45, .28]]) k.box(0, L, .42, .82, z, z + t, S, C); const q = Math.floor(L / .55); for (let j = 0; j < q; j++) { const x = (j + .5) * L / q; k.box(x - .1, x + .1, .52, .72, 86.5, 87.5, S, C); } }); }
  // shallow bays from the 7th to the 14th floor
  for (const [a, b, T] of [[[9.0, -33.6], [8.0, 18.6], [.2, .5, .8]], [[2.2, 21.26], [-15.9, -24.2], [.2, .5, .8]]]) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), rot = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; for (const t of T) k.at(lerp(a[0], b[0], t), lerp(a[1], b[1], t), 0, rot, () => { const P = [[-3.6, .05], [-2.75, -.7], [2.75, -.7], [3.6, .05]]; k.walls(P, 29.8, 58.6, { open: 1 }); k.band(P, 28.9, [[-.2, 0], [.1, .5], [.25, .9]], S, C, 1); k.band(P, 58.4, [[0, 0], [.35, .4], [.35, .9], [-.4, 1.3]], S, C, 1); }); }
  { const IN = off(FI, -5.2); k.prism(IN, 86.3, 89.9, M.brick, 0xd9d2c3, { topMat: M.stone, topCol: 0x8d8a84 }); } k.box(-6, -1, -20, -12, 89.9, 92.8, M.brick, 0xc9bda6); k.at(5, 22.6, 86.3, 180, () => { k.box(-1.6, 1.6, -.4, .4, 0, 1.1, S, C); for (const e of [-1, 1]) k.figure(e * .8, 0, 1.1, 2.2, S, C); }); k.rod([4.4, 10, 89.9], [4.4, 10, 103], .09, M.white, 0xdedede, 6);
} };

MON[1035381] = { at: [171, -1975, -29.2], solid: [[-46.8, 46.8, -51.5, -45]], drop: (z, x, y) => z > 39 && Math.abs(x) < 11.5 && y < -36, make(k) { // Grand Central: 42nd Street front
  const C = 0xd6ccb8, S = M.stone, W = 45.9, X = [-19.4, 0, 19.4];
  k.at(0, -46.1, 0, 0, () => {
    const O = X.map(x => opening(x - 5.1, x + 5.1, 7.6, 20.4, 'r', 16)); k.slab([[-W, 0], [W, 0], [W, 38.4], [-W, 38.4]], -1.5, .5, M.ashlar, C, { holes: O }); k.box(-46.6, 46.6, -5.2, 0, 0, 6.9, M.ashlar, C); k.box(-47, 47, -5.6, 0, 6.6, 7.3, S, C); // street base carrying the Park Avenue viaduct
    if (!k.far) line(56, -46.5, 46.5, x => k.box(x - .22, x + .22, -5.3, -4.95, 7.3, 8.3, S, C)); k.box(-46.8, 46.8, -5.4, -4.9, 8.3, 8.6, S, C);
    for (const x of X) { k.box(x - 5.2, x + 5.2, -.3, -.1, 7.6, 25.6, M.glass, 0x35424a); if (!k.far) { for (let i = -3; i <= 3; i++) k.box(x + i * 1.35 - .1, x + i * 1.35 + .1, -.6, -.25, 7.6, 20.4 + Math.sqrt(Math.max(0, 25 - (i * 1.35) ** 2)), M.bronze, 0x4a4a40); for (let z = 9.2; z < 25; z += 1.6) { const h = z > 20.4 ? Math.sqrt(Math.max(0, 25 - (z - 20.4) ** 2)) : 5.05; k.box(x - h, x + h, -.55, -.25, z - .07, z + .07, M.bronze, 0x4a4a40); } } }
    for (const x of [-36, -28, -19.4, -9.7, 0, 9.7, 19.4, 28, 36]) k.box(x - 2.6, x + 2.6, -5.35, -5.1, 0, 4.4, M.glass, 0x4a4a40);
    for (const [a, b] of [[-26.9, 1], [-9.7, 2], [9.7, 2], [26.9, 1]]) { const w = b > 1 ? 4.2 : 1.9, xs = b > 1 ? [-3.35, -1.85, 1.85, 3.35] : [-.85, .85]; k.box(a - w, a + w, -3.6, -1.5, 7.3, 10.4, M.ashlar, C); for (const u of xs) k.column(a + u, -2.6, 10.4, 16.7, .7, 'd', S, C); if (b > 1) { k.box(a - .85, a + .85, -1.62, -1.5, 12.4, 18.4, M.glass, GLASS); k.box(a - 1.2, a + 1.2, -1.9, -1.5, 18.6, 19.2, S, C); } }
    k.box(-28.9, 28.9, -3.5, -1.5, 27.1, 29.3, S, C, 1); for (const e of [-1, 1]) k.box(e < 0 ? -W : 28.9, e < 0 ? -28.9 : W, -2, -1.5, 27.1, 29.3, S, C, 1);
    const Q = [[-W, 1], [-W, -3.3], [W, -3.3], [W, 1]]; k.band(Q, 29.2, [[0, 0], [.2, .1], [.2, .6], [.9, 1], [1.7, 1.4], [1.8, 2.1], [0, 2.4]], S, C, 1); k.box(-W, W, -3.3, 0, 29.2, 31.5, S, C, 1); if (!k.far) line(92, -W, W, x => k.box(x - .22, x + .22, -4.3, -3.3, 29.75, 30.25, S, C, 1));
    k.band([[-W, 1], [-W, -1.5], [W, -1.5], [W, 1]], 36.9, CORNICE(1.1), S, C, 1);
    for (const x of [-43, 43, -13.4, 13.4]) { k.lathe(x, -1.6, [[0, 32.4], [1.4, 33], [1.7, 34.6], [1.2, 36.2], [.1, 36.9]], 8, S, C, { soft: 1, sy: .5 }); k.box(x - 2.2, x + 2.2, -2.1, -1, 36.7, 38.9, S, C); }
    k.at(0, -1.52, 33.4, 0, () => k.text('GRAND CENTRAL TERMINAL', 1.35, .19, M.bronze, 0x5a4a30, { d: .08 }));
    k.at(0, -.4, 4.2, 0, () => { // clock and the Mercury group
      k.box(-7.4, 7.4, -2.6, 2, 32.4, 34.4, S, C); k.slab([...circle(3.1, 24, 0, 36.6)], -2.6, 0, S, C); k.slab(circle(2.05, 24, 0, 36.6), -2.85, -2.5, M.gold, GOLD); k.slab(circle(1.8, 24, 0, 36.6), -2.95, -2.8, M.lamp, 0xc9b98a); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.slab(circle(.17, 6, Math.cos(a) * 1.5, 36.6 + Math.sin(a) * 1.5), -3.02, -2.9, M.bronze, 0x20304a); } k.rod([0, -3.02, 36.6], [.7, -3.02, 37.6], .07, M.bronze, 0x15181c, 4); k.rod([0, -3.02, 36.6], [-.2, -3.02, 38.1], .05, M.bronze, 0x15181c, 4);
      k.box(-2.2, 2.2, -1.6, 1.4, 34.4, 39.4, S, C); k.figure(0, -.9, 39, 6.6, S, C); k.rod([.8, -1, 44], [2.3, -1.5, 45.6], .26, S, C); k.lathe(0, -.9, [[.62, 45.3], [.66, 45.6], [.2, 46]], 8, S, C); k.rod([-.6, -.6, 43.4], [-2.6, -.2, 41.8], .5, S, C, 8, .2);
      for (const s of [-1, 1]) { k.at(s * 4.3, -1.2, 34.4, 0, () => { k.figure(0, 0, .6, 5, S, C); k.rod([0, -.3, 2], [s * 2.9, -.9, 1], .95, S, C, 8, .5); k.rod([s * 2.7, -.9, 1.1], [s * 3.6, -1.1, .2], .5, S, C, 8, .35); k.ball(s * -1.6, .2, 1.3, 1.5, S, C, 10); }); k.rod([s * 1.6, .2, 41], [s * 3.6, .4, 42.6], .7, S, C, 8, .2); }
    });
  });
} };

const tube = (k, R, m, c, n = 10) => k.grid(R.map(([y, w, h, z, x = 0]) => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * TAU; return [x + Math.cos(a) * w, y, z + Math.sin(a) * h]; })), m, c, { smooth: true });
const lion = (k, col) => { k.box(-1.05, 1.05, -2.5, 2.3, 0, 1.9, M.ashlar, 0xcfc8b8); k.at(0, 0, 1.9, 0, () => { const S = M.stone;
  tube(k, [[2.1, .08, .08, .5], [1.95, .5, .5, .55], [1.5, .72, .62, .62], [.7, .6, .55, .75], [-.2, .62, .72, .98], [-.7, .55, .8, 1.25], [-1.0, .25, .4, 1.5]], S, col); // body rising to the chest
  tube(k, [[-.25, .15, .2, 1.7], [-.4, .7, .82, 1.68], [-.95, .86, .95, 1.7], [-1.32, .62, .7, 1.8], [-1.4, .4, .42, 1.82]], S, col, 14); tube(k, [[-1.3, .42, .44, 1.84], [-1.6, .36, .36, 1.8], [-1.85, .25, .24, 1.68], [-1.95, .12, .12, 1.68]], S, col); // mane and muzzle
  for (const s of [-1, 1]) { tube(k, [[-.3, .2, .24, .3, s * .42], [-1.4, .19, .2, .2, s * .44], [-2.1, .22, .18, .18, s * .44], [-2.25, .1, .1, .16, s * .44]], S, col, 8); k.rod([s * .46, -.45, .25], [s * .4, -.6, 1.1], .24, S, col, 8, .3); tube(k, [[2.0, .1, .2, .4, s * .55], [1.6, .3, .48, .5, s * .62], [1.0, .28, .42, .45, s * .64], [.4, .16, .16, .2, s * .66], [-.1, .1, .1, .14, s * .66]], S, col, 8); k.ball(s * .4, -1.22, 2.38, .1, S, col, 6); } }); };
MON[1034194] = { at: [-255, -1926, -29], solid: [[46, 59.5, -16.8, 21.2], [59.5, 65.8, 15.6, 18], [59.5, 65.8, -13.6, -11.2]], make(k) { // New York Public Library: Fifth Avenue portico
  const C = 0xd0c8b7, S = M.stone;
  k.at(47.6, 2.2, 0, 90, () => {
    const O = [-9.6, 0, 9.6].map(x => opening(x - 2.7, x + 2.7, 5.4, 13.4, 'r', 14)); k.slab([[-17.6, 0], [17.6, 0], [17.6, 24.5], [-17.6, 24.5]], -.8, 2.2, M.ashlar, C, { holes: O }); for (const e of [-1, 1]) k.box(e < 0 ? -17.6 : 17.55, e < 0 ? -17.55 : 17.6, -.8, 6, 0, 24.5, M.ashlar, C);
    for (const x of [-9.6, 0, 9.6]) { k.face([[x - 2.8, .7, 5.4], [x + 2.8, .7, 5.4], [x + 2.8, .7, 16.3], [x - 2.8, .7, 16.3]], M.dark, 0xb8aa90); k.box(x - 1.5, x + 1.5, .35, .65, 5.4, 10.4, M.bronze, BRONZE); }
    for (const x of [-14.4, -4.8, 4.8, 14.4]) { for (const u of [-1.25, 1.25]) k.column(x + u, -2.3, 5.4, 11.7, .68, 'c', S, C); k.box(x - 2.4, x + 2.4, -3.3, -.8, 17.1, 19.4, S, C, 1); k.band([[x - 2.4, -.8], [x - 2.4, -3.3], [x + 2.4, -3.3], [x + 2.4, -.8]], 18.9, CORNICE(.9), S, C, 1); for (const u of (Math.abs(x) > 10 ? [0] : [-1.1, 1.1])) k.figure(x + u, -2, 20, 3.6, S, C); }
    k.band([[-17.6, 2], [-17.6, -.8], [17.6, -.8], [17.6, 2]], 18.9, CORNICE(1), S, C, 1); k.band([[-17.6, 2], [-17.6, -.8], [17.6, -.8], [17.6, 2]], 23.8, CORNICE(.9), S, C, 1); k.box(-17.4, 17.4, -.6, 6, 24.5, 25.3, S, C);
    k.box(-12.5, 12.5, -.75, 4, 25.3, 26.9, S, C); k.at(0, -.76, 25.6, 0, () => k.text('THE NEW YORK PUBLIC LIBRARY', .85, .12, M.bronze, 0x7a705c, { d: .06 }));
    k.box(-19, 19, -5.2, -.4, -.6, 5.4, M.ashlar, C); k.steps(26, 5.3, 16, .42, -5.2, S, 0xd8d2c5); for (const s of [-1, 1]) { k.box(s * 14.6 - 1.2, s * 14.6 + 1.2, -13, -5, -.6, 3.2, M.ashlar, C); k.at(s * 14.6, -15.6, -.3, 0, () => lion(k, 0xc9b6aa)); }
    for (const s of [-1, 1]) { line(6, 21.6, 49.5, x => { k.column(s * x, 5.75, 6.4, 12.2, .62, 'c', S, C); }); k.box(s > 0 ? 18 : -52.5, s > 0 ? 52.5 : -18, 5.1, 7.2, 18.6, 20.6, S, C, 1); k.band(s > 0 ? [[18, 5.1], [52.5, 5.1]] : [[-52.5, 5.1], [-18, 5.1]], 20, CORNICE(.9), S, C, 1); k.box(s > 0 ? 18 : -52.5, s > 0 ? 52.5 : -18, 4.9, 7.2, -.6, 6.4, M.ashlar, C); }
  });
} };

MON[1081150] = { at: [256, -1331, -28.5], make(k) { // St. Patrick's Cathedral: west front, buttresses and pinnacles
  const C = 0xcbc5b7, S = M.stone, GL = 0x232b3c;
  k.at(-50.2, -.45, 0, -90, () => { // x runs toward downtown
    const door = opening(-3.4, 3.4, 0, 8.6, 'p', 12); k.slab([[-6.6, 0], [6.6, 0], [6.6, 34], [0, 43.4], [-6.6, 34]], -1.7, .2, M.ashlar, C, { holes: [door, circle(4.15, 28, 0, 26.6)] });
    for (let i = 1; i < 4; i++) k.slab(opening(-3.4 - i * .42, 3.4 + i * .42, 0, 8.6, 'p', 12), -1.7 - i * .32, -1.7 - i * .32 + .34, S, C, { holes: [opening(-3.4 - (i - 1) * .42, 3.4 + (i - 1) * .42, .02, 8.6, 'p', 12)] });
    k.face([[-3.5, -.1, 0], [3.5, -.1, 0], [3.5, -.1, 14.5], [-3.5, -.1, 14.5]], M.dark, 0x8b7a62); k.box(-2.5, 2.5, -.5, -.15, 0, 6.6, M.bronze, BRONZE);
    k.slab([[-5.6, 13.5], [-4.9, 13.5], [0, 20], [4.9, 13.5], [5.6, 13.5], [0, 21.4]], -2.7, -1.7, S, C);
    k.slab(circle(4.1, 28, 0, 26.6), -.5, -.2, M.glass, GL, { rim: false }); k.slab(circle(4.7, 28, 0, 26.6), -2, -1.7, S, C, { holes: [circle(4.1, 28, 0, 26.6)] }); if (!k.far) { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.rod([Math.cos(a) * 1.1, -.75, 26.6 + Math.sin(a) * 1.1], [Math.cos(a) * 4.1, -.75, 26.6 + Math.sin(a) * 4.1], .13, S, C, 4); k.slab(circle(.72, 10, Math.cos(a + .26) * 3.15, 26.6 + Math.sin(a + .26) * 3.15), -.8, -.6, S, C, { holes: [circle(.5, 10, Math.cos(a + .26) * 3.15, 26.6 + Math.sin(a + .26) * 3.15)] }); } k.slab(circle(1.15, 14, 0, 26.6), -.85, -.6, S, C, { holes: [circle(.85, 14, 0, 26.6)] }); }
    k.box(-6.6, 6.6, -1.95, -1.7, 21.6, 22.1, S, C); k.lathe(0, -.8, [[.5, 43], [.35, 44.4], [.1, 47]], 6, S, C); k.box(-.9, .9, -.95, -.65, 45.6, 45.95, S, C);
    for (const x of [-11.6, 11.65]) {
      k.slab([[x - 5.1, 0], [x + 5.1, 0], [x + 5.1, 49.7], [x - 5.1, 49.7]], -1.3, .2, M.ashlar, C, { holes: [opening(x - 1.9, x + 1.9, 0, 5.4, 'p'), opening(x - 1.7, x + 1.7, 14, 23.6, 'p'), opening(x - 2.7, x - .35, 32.5, 43, 'p'), opening(x + .35, x + 2.7, 32.5, 43, 'p')] });
      k.face([[x - 3, -.1, 0], [x + 3, -.1, 0], [x + 3, -.1, 47], [x - 3, -.1, 47]], M.glass, GL); k.box(x - 1.5, x + 1.5, -.5, -.05, 0, 4.4, M.bronze, BRONZE); k.slab([[x - 3.6, 9], [x - 3.1, 9], [x, 13], [x + 3.1, 9], [x + 3.6, 9], [x, 14]], -1.9, -1.3, S, C); k.box(x - .18, x + .18, -1, -.4, 14, 26.5, S, C);
      for (const z of [12.5, 30.5, 49]) k.band([[x - 5.3, .2], [x - 5.3, -1.4], [x + 5.3, -1.4], [x + 5.3, .2]], z, CORNICE(.6), S, C, 1);
      for (const u of [-5, 5]) { k.box(x + u - .75, x + u + .75, -2.6, -.6, 0, 22, S, C); k.box(x + u - .65, x + u + .65, -2, -.6, 22, 48, S, C); pinnacle(k, x + u, -1.4, 48, 1.5, 11.5, C); pinnacle(k, x + u, 8.7, 48, 1.5, 11.5, C); }
      for (const u of [0]) k.at(x, -1.2, 49.8, 0, () => { k.slab([[-2.6, 0], [2.6, 0], [0, 6.4]], -.4, .4, S, C, { back: 1 }); });
    }
  });
  for (const s of [-1, 1]) line(7, -41, 0, x => { const y = s < 0 ? -20.9 : 20.1; k.box(x - .6, x + .6, y - .9, y + .9, 0, 19.5, S, C); pinnacle(k, x, y, 19, 1.3, 8, C); const y2 = s < 0 ? -8.7 : 7.2; pinnacle(k, x, y2, 33, 1, 6.5, C); if (!k.far) k.rod([x, y, 20.5], [x, y2, 29.5], .35, S, C, 4); });
  for (const s of [-1, 1]) for (const x of [21, 28, 35]) pinnacle(k, x, s < 0 ? -19.6 : 17.7, 18.5, 1.2, 7, C); pinnacle(k, 12, -.6, 41, 1.4, 14, 0x55585c, M.slate);
  for (const [y, r] of [[-23.9, 0], [22.4, 180]]) k.at(12.1, y, 0, r, () => { k.slab([[-4.4, 0], [4.4, 0], [4.4, 34], [0, 42.4], [-4.4, 34]], -.8, .4, M.ashlar, C, { holes: [opening(-2.6, 2.6, 12, 24.5, 'p', 12), opening(-1.6, 1.6, 0, 5, 'p')] }); k.face([[-2.8, 0, 0], [2.8, 0, 0], [2.8, 0, 31], [-2.8, 0, 31]], M.glass, GL); for (const u of [-.85, .85]) k.box(u - .12, u + .12, -.5, -.1, 12, 27, S, C); for (const u of [-4.4, 4.4]) pinnacle(k, u, -.4, 33, 1.5, 11, C); });
} };

MON[1001028] = { at: [-2787, -6937, -31.8], make(k) { // Trinity Church: tower front, clocks and pinnacles
  const C = 0x97806e, S = M.ashlar, X = 36.3;
  k.at(X, 0, 0, 0, () => {
    for (const r of [90, 0, 180]) k.at(r === 90 ? 4.4 : 0, r === 0 ? -5 : r === 180 ? 5 : 0, 0, r, () => { k.slab([[-4.7, 0], [4.7, 0], [4.7, 41], [-4.7, 41]], -.45, .3, S, C, { holes: [[[-1.95, 1], [-.35, 1], [-.35, 31], [-1.15, 33.4], [-1.95, 31]].map(p => p[1] === 1 ? [p[0], 25.4] : p), [[.35, 25.4], [1.95, 25.4], [1.95, 31], [1.15, 33.4], [.35, 31]], ...(r === 90 ? [opening(-1.9, 1.9, 7.6, 14.2, 'p', 12)] : [])] }); if (r === 90) { k.face([[-2, -.05, 7.5], [2, -.05, 7.5], [2, -.05, 17.6], [-2, -.05, 17.6]], M.glass, 0x2d3440); for (const u of [-.65, .65]) k.box(u - .08, u + .08, -.3, -.05, 7.6, 16.4, M.stone, C); k.slab([[-2.7, 14], [-2.1, 14], [0, 18.6], [2.1, 14], [2.7, 14], [0, 20.4]], -.8, -.45, M.stone, C); } k.face([[-2, -.02, 25], [2, -.02, 25], [2, -.02, 33.6], [-2, -.02, 33.6]], M.dark, 0x6a5a4c); for (let z = 25.8; z < 32; z += .8) k.box(-1.95, 1.95, -.25, -.1, z, z + .22, M.slate, 0x6b5a4c); for (const u of [-1.15, 1.15]) k.slab([[u - 1.25, 31], [u - .85, 31], [u, 34], [u + .85, 31], [u + 1.25, 31], [u, 35.8]], -.75, -.45, M.stone, C); k.slab([[0, 19.6], [2.5, 22.6], [0, 25.6], [-2.5, 22.6]], -.6, -.4, M.stone, C); k.slab(circle(1.35, 20, 0, 22.6), -.7, -.4, M.bronze, 0x20242a); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.slab(circle(.1, 4, Math.cos(a) * 1.08, 22.6 + Math.sin(a) * 1.08), -.78, -.68, M.gold, GOLD); } k.rod([0, -.78, 22.6], [.5, -.78, 23.2], .05, M.gold, GOLD, 4); k.rod([0, -.78, 22.6], [-.25, -.78, 23.6], .04, M.gold, GOLD, 4); });
    for (const a of [-1, 1]) for (const b of [-1, 1]) { k.box(a * 4.6 - .85, a * 4.6 + .85, b * 5 - .85, b * 5 + .85, 0, 41, S, C); pinnacle(k, a * 4.6, b * 5, 40.4, 1.7, 13, C, S); pinnacle(k, a * 2.4, b * 5.1, 40.6, .7, 5, C, S); pinnacle(k, a * 4.7, b * 2.4, 40.6, .7, 5, C, S); }
    k.band([[-4.9, -5.3], [4.9, -5.3], [4.9, 5.3], [-4.9, 5.3]], 40, [[0, 0], [.35, .3], [.35, 1.6], [-.3, 1.6]], S, C);
    k.at(5, 0, 0, 90, () => { k.slab([[-3.2, 0], [3.2, 0], [3.2, 5.4], [0, 7.4], [-3.2, 5.4]], -1.5, 0, S, C, { holes: [opening(-1.6, 1.6, 0, 3, 'p')] }); k.face([[-1.8, -.3, 0], [1.8, -.3, 0], [1.8, -.3, 5.6], [-1.8, -.3, 5.6]], M.bronze, BRONZE); });
    k.lathe(0, 0, [[.25, 83], [.5, 83.6], [.1, 84.6], [.08, 87]], 6, M.gold, GOLD); k.box(-.08, .08, -.6, .6, 85.6, 85.8, M.gold, GOLD);
  });
  for (const s of [-1, 1]) line(7, -12, 28, x => { const y = s < 0 ? -12.6 : 12.1; k.box(x - .55, x + .55, y - .9, y + .9, 0, 10.5, S, C); pinnacle(k, x, y, 10.4, 1.1, 5.2, C, S); pinnacle(k, x, s < 0 ? -6.9 : 5.5, 20.5, .8, 4, C, S); });
} };

MON[1082706] = { at: [1472, 3693, -28.4], solid: [[-89, -80, -32.5, 32.5]], make(k) { // St. John the Divine: west front
  const C = 0xb9b0a0, S = M.ashlar, GL = 0x232b3c;
  k.at(-81.4, .4, 0, -90, () => {
    k.slab([[-9.6, 0], [9.6, 0], [9.6, 46], [0, 56.5], [-9.6, 46]], -1.6, .4, S, C, { holes: [opening(-4.6, 4.6, 0, 11, 'p', 12), circle(6.1, 32, 0, 30.5)] }); k.face([[-4.8, 0, 0], [4.8, 0, 0], [4.8, 0, 19.5], [-4.8, 0, 19.5]], M.dark, 0x8b7a62); for (const x of [-2.1, 2.1]) k.box(x - 1.8, x + 1.8, -.5, -.1, 0, 8, M.bronze, BRONZE); k.slab(circle(6.1, 32, 0, 30.5), -.4, 0, M.glass, GL, { rim: false });
    for (let i = 1; i < 4; i++) k.slab(opening(-4.6 - i * .5, 4.6 + i * .5, 0, 11, 'p', 12), -1.6 - i * .5, -1.1 - i * .5, M.stone, C, { holes: [opening(-4.6 - (i - 1) * .5, 4.6 + (i - 1) * .5, .02, 11, 'p', 12)] });
    if (!k.far) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; k.rod([Math.cos(a) * 1.3, -.7, 30.5 + Math.sin(a) * 1.3], [Math.cos(a) * 6.1, -.7, 30.5 + Math.sin(a) * 6.1], .16, M.stone, C, 4); } k.slab(circle(1.5, 16, 0, 30.5), -.9, -.5, M.stone, C, { holes: [circle(1.0, 16, 0, 30.5)] });
    for (const x of [-15.5, 15.5]) { k.slab([[x - 5.2, 0], [x + 5.2, 0], [x + 5.2, 44], [x - 5.2, 44]], -1.2, .4, S, C, { holes: [opening(x - 2.6, x + 2.6, 0, 8, 'p'), opening(x - 2.3, x + 2.3, 19, 33, 'p')] }); k.face([[x - 3, 0, 0], [x + 3, 0, 0], [x + 3, 0, 38.5], [x - 3, 0, 38.5]], M.glass, GL); k.box(x - .2, x + .2, -.7, -.2, 19, 36, M.stone, C); }
    for (const x of [-26.5, 26.5]) { k.slab([[x - 5.8, 0], [x + 5.8, 0], [x + 5.8, 54], [x - 5.8, 54]], -1.8, .4, S, C, { holes: [opening(x - 2.4, x + 2.4, 0, 7, 'p'), opening(x - 2.2, x + 2.2, 20, 32, 'p'), opening(x - 2.2, x + 2.2, 40, 47, 'p')] }); k.face([[x - 3, 0, 0], [x + 3, 0, 0], [x + 3, 0, 52], [x - 3, 0, 52]], M.glass, GL); }
    for (const x of [-32.4, -20.7, -10.2, 10.2, 20.7, 32.4]) { k.box(x - 1.1, x + 1.1, -3.6, 0, 0, 40, S, C); pinnacle(k, x, -2, 40, 2.2, 14, C, S); } for (const z of [16.5, 39]) k.band([[-32, 0], [-32, -1.8], [32, -1.8], [32, 0]], z, CORNICE(.8), M.stone, C, 1); k.steps(60, 1.6, 8, .5, -3.6, M.stone, C);
  });
} };

MON[1083810] = { at: [1339, 990, -29.2], solid: [[68, 74.6, -34.8, 28.2], [74.6, 82.4, -29, 22.5]], make(k) { // Metropolitan Museum: Fifth Avenue front and steps
  const C = 0xd9d0bd, S = M.stone, A = 0xd3cab7;
  k.at(69.4, -3.3, 0, 90, () => {
    const O = [-16.4, 0, 16.4].map(x => opening(x - 4.3, x + 4.3, 5, 14.2, 'r', 16)); k.slab([[-31, 0], [31, 0], [31, 23.4], [-31, 23.4]], -1.4, .4, M.ashlar, C, { holes: O }); for (const e of [-1, 1]) k.box(e < 0 ? -31 : 30.9, e < 0 ? -30.9 : 31, -1.4, 5, 0, 23.4, M.ashlar, C);
    for (const x of [-16.4, 0, 16.4]) { k.slab(opening(x - 4.3, x + 4.3, 5, 14.2, 'r', 16), -.1, .2, M.glass, 0x38424a, { rim: false }); if (!k.far) { for (const u of [-2.2, 0, 2.2]) k.box(x + u - .12, x + u + .12, -.35, -.05, 5, 17.4, M.bronze, 0x4a4338); for (const z of [9.6, 14.2]) k.box(x - 4.3, x + 4.3, -.35, -.05, z - .15, z + .15, M.bronze, 0x4a4338); } }
    for (const x of [-26.2, -8.2, 8.2, 26.2]) { for (const u of [-1.75, 1.75]) k.column(x + u, -3.2, 5, 13.4, .82, 'c', S, A); k.box(x - 3.3, x + 3.3, -4.4, -1.4, 18.4, 21, S, A, 1); k.band([[x - 3.3, -1.4], [x - 3.3, -4.4], [x + 3.3, -4.4], [x + 3.3, -1.4]], 20.5, CORNICE(1), S, A, 1); for (const [q, z, w] of [[0, 21.6, 2.7], [0, 23.2, 1.9], [0, 24.8, 1.1]]) k.box(x - w, x + w, -4.1 + (2.7 - w) * .3, -1.5, z, z + 1.6, M.rock, C); }
    k.band([[-31, 2], [-31, -1.4], [31, -1.4], [31, 2]], 20.5, CORNICE(1.2), S, A, 1); k.band([[-31, 2], [-31, -1.4], [31, -1.4], [31, 2]], 23.2, CORNICE(.7), S, A, 1);
    k.box(-31.5, 31.5, -5.2, 0, -.6, 5, M.ashlar, C); k.steps(36, 4.95, 15, .52, -5.2, S, 0xcfc8b8, .52);
    for (const [x, c] of [[-22.5, 0x8c1f28], [22.5, 0x8c1f28]]) k.box(x - 1.6, x + 1.6, -1.75, -1.6, 7.5, 16.5, M.white, c);
  });
} };

const amnh = { C: 0xa88a7c, G: 0xc4b4aa };
const turret = (k, x, y, r, z1, z2) => { k.lathe(x, y, [[r, 0], [r, 8], [r + .25, 8.2], [r + .25, 8.8], [r, 9], [r, z1 - 5], [r + .3, z1 - 4.8], [r + .3, z1 - 4.2], [r, z1 - 4], [r, z1], [r + .7, z1 + .8]], 20, M.rock, amnh.C, { open: 1 }); k.lathe(x, y, [[r + .8, z1 + .8], [r * .5, lerp(z1, z2, .55)], [.05, z2]], 20, M.slate, 0x7d4a3c, { open: 1 }); k.rod([x, y, z2], [x, y, z2 + 2.4], .07, M.bronze, BRONZE, 4); if (!k.far) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; k.at(x + Math.cos(a) * r, y + Math.sin(a) * r, 0, a * 180 / Math.PI + 90, () => { for (const [a, b] of [[z1 - 3, z1 - .8], [12, 15.6], [19, 22]]) k.box(-.5, .5, -.12, .2, a, b, M.glass, GLASS); }); } };
MON[1083846] = { at: [430, 1153, -29], solid: [[90, 96.4, 29.2, 65.2], [96.4, 100.9, 32.2, 62.2], [-26.1, -9.1, -78, -69]], drop: () => 27, make(k) { // American Museum of Natural History: 77th Street castle and the Central Park West arch
  const { C, G } = amnh;
  for (const [x, y, r, a, b] of [[-119.6, -56, 6.4, 34, 47], [83.4, -56, 6.4, 34, 47], [-39.5, -57, 5, 30, 40], [3.6, -57, 5, 30, 40], [-30, -69.4, 4.9, 32, 44], [-5.6, -69.4, 4.9, 32, 44]]) turret(k, x, y, r, a, b);
  const hip = (x0, x1, y0, y1, z, h) => { const w = (y1 - y0) / 2, m = (y0 + y1) / 2; if (x1 - x0 > y1 - y0) { k.face([[x0, y0, z], [x1, y0, z], [x1 - w, m, z + h], [x0 + w, m, z + h]], M.slate, 0x7d4a3c); k.face([[x1, y1, z], [x0, y1, z], [x0 + w, m, z + h], [x1 - w, m, z + h]], M.slate, 0x7d4a3c); k.face([[x1, y0, z], [x1, y1, z], [x1 - w, m, z + h]], M.slate, 0x7d4a3c); k.face([[x0, y1, z], [x0, y0, z], [x0 + w, m, z + h]], M.slate, 0x7d4a3c); } };
  hip(-113, -45, -50.2, -30, 27, 7); hip(9, 77, -50.4, -30, 27, 7); hip(-34, -1, -62.5, -40, 27, 9);
  k.at(-17.6, -70, 0, 0, () => { k.slab([[-7.5, 0], [7.5, 0], [7.5, 11], [-7.5, 11]], -3, 0, M.rock, C, { holes: [-4.6, 0, 4.6].map(x => opening(x - 1.7, x + 1.7, 3.4, 6.4, 'r')) }); k.face([[-7, -.4, 3], [7, -.4, 3], [7, -.4, 9], [-7, -.4, 9]], M.dark, 0x5a4436); k.steps(17, 3.4, 10, .5, -3, M.stone, 0xb9a79a); for (const x of [-4.6, 0, 4.6]) k.slab(opening(x - 1.9, x + 1.9, 13, 21, 'r'), -.35, .1, M.glass, GLASS); });
  k.at(91.4, 47.2, 0, 90, () => { // Theodore Roosevelt Memorial
    const W = 17.8; k.slab([[-W, 0], [W, 0], [W, 24], [-W, 24]], -1, .3, M.ashlar, G, { holes: [opening(-5.2, 5.2, 3, 12.5, 'r', 18)] }); k.slab(opening(-5.2, 5.2, 3, 12.5, 'r', 18), -.3, -.1, M.glass, 0x38424a, { rim: false }); for (const u of [-3.4, -1.7, 0, 1.7, 3.4]) k.box(u - .1, u + .1, -.55, -.2, 3, 16.4, M.bronze, BRONZE); k.box(-5.2, 5.2, -.6, -.2, 6.8, 7.4, M.bronze, BRONZE);
    for (const x of [-13.4, -8, 8, 13.4]) { k.column(x, -3, 3, 13.6, .85, 'i', M.stone, G); k.box(x - 1.3, x + 1.3, -4.2, -1, 16.6, 18.6, M.stone, G, 1); k.figure(x, -2.8, 18.6, 3.8, M.stone, G); }
    k.band([[-W, 2], [-W, -1], [W, -1], [W, 2]], 17.6, CORNICE(1), M.stone, G, 1); k.box(-W, W, -.6, 5, 24, 26.5, M.ashlar, G); k.band([[-W, 2], [-W, -.6], [W, -.6], [W, 2]], 25.8, CORNICE(.8), M.stone, G, 1); k.at(0, -1.01, 22.7, 0, () => k.text('THEODORE ROOSEVELT MEMORIAL', .8, .12, M.bronze, 0x6a5a4c, { d: .06 })); k.box(-18, 18, -5, 0, -.6, 3, M.ashlar, G); k.steps(30, 2.95, 9, .5, -5, M.stone, G);
  });
} };
MON[1090575] = { at: [417, 1232, -26.9], drop: () => true, make(k) { // Rose Center: a sphere in a glass cube
  k.walls([[65.7, 52.7], [46, 52.7], [46, 17], [9, 17], [9, 52.7], [-34.3, 52.7], [-35, 17.3], [-28.7, 11.4], [-41.9, 5.2], [-46.8, -7.2], [-47.3, -15.6], [-64.9, -23.9], [-65.8, -40.1], [-46, -46], [-37.5, -41.3], [-7, -42.3], [-7.6, -57.9], [18.8, -59.2], [19.4, -42], [16.4, -41.9], [15.5, -5.6], [44.9, -4.1], [47.6, -8.4], [96.7, -9.9], [97.6, 14.2], [64.8, 14.8]], 0, 25, { top: 1 });
  const x0 = 9, x1 = 46, y0 = 17, y1 = 53, H = 29, W = 0xe6eaec; k.box(x0, x1, y0, y1, -.6, 3.4, M.ashlar, 0x8d8f90); k.ball(27.5, 35, 16.6, 12.6, M.white, 0xeceeee, 26); k.lathe(27.5, 35, [[13.6, 14.6], [14.4, 14.6], [14.4, 15.4], [13.6, 15.4]], 30, M.white, W, { open: 1 });
  const g = (a, b) => k.rod(a, b, .1, M.white, W, 4); for (let i = 0; i <= 12; i++) { const x = lerp(x0, x1, i / 12), y = lerp(y0, y1, i / 12); if (k.far && i % 3) continue; g([x, y1, 3.4], [x, y1, H]); g([x0, y, 25], [x0, y, H]); g([x1, y, 25], [x1, y, H]); g([x, y0, H], [x, y1, H]); g([x0, y, H], [x1, y, H]); } for (let z = 3.4; z <= H + .1; z += 3.2) g([x0, y1, z], [x1, y1, z]);
} };

MON[1078981] = { at: [-2703, -7059, -27.4], solid: [[22, 25.8, -25.5, 15.5]], make(k) { // New York Stock Exchange: Broad Street temple front
  const C = 0xd1cab9, S = M.stone;
  k.at(22.6, -5, 0, 90, () => {
    const W = 17.4; k.slab([[-20.5, 0], [20.5, 0], [20.5, 7.6], [-20.5, 7.6]], -2.6, .5, M.ashlar, C, { holes: [-15.4, -9.3, -3.1, 3.1, 9.3, 15.4].map(x => opening(x - 1.6, x + 1.6, 0, 4.6, 'r')) }); k.face([[-20, -.4, 0], [20, -.4, 0], [20, -.4, 6.6], [-20, -.4, 6.6]], M.glass, 0x39444a); for (const x of [-15.4, -9.3, -3.1, 3.1, 9.3, 15.4]) { for (const u of [-.8, 0, .8]) k.box(x + u - .05, x + u + .05, -.6, -.4, 0, 6.2, M.bronze, BRONZE); k.box(x - 1.6, x + 1.6, -.65, -.4, 2.7, 3, M.bronze, BRONZE); } k.box(-20.7, 20.7, -3.2, 0, 7.6, 8.5, S, C, 1);
    k.box(-W + .8, W - .8, -.3, -.1, 8.5, 24, M.glass, 0x3a464d); for (let i = -9; i <= 9; i++) k.box(i * 1.78 - .09, i * 1.78 + .09, -.5, -.2, 8.5, 24, M.bronze, 0x5a5348); for (let z = 11; z < 24; z += 2.6) k.box(-W, W, -.45, -.2, z - .08, z + .08, M.bronze, 0x5a5348); for (const s of [-1, 1]) { k.box(s * 18.9 - 1.6, s * 18.9 + 1.6, -2.6, 0, 8.5, 24.4, M.ashlar, C); }
    for (let i = 0; i < 6; i++) k.column(-14.6 + i * 5.84, -1.9, 8.5, 15.9, .78, 'c', S, C); k.box(-20.5, 20.5, -3, 0, 24.4, 26.9, S, C, 1); k.band([[-20.5, 0], [-20.5, -3], [20.5, -3], [20.5, 0]], 26.2, CORNICE(.9), S, C, 1);
    k.at(0, -3.2, 0, 0, () => k.pediment(42, 8.4, 3, 27.3, S, C, 0xcfc7b6)); k.at(0, -3.02, 25.1, 0, () => k.text('NEW YORK STOCK EXCHANGE', 1.0, .15, M.bronze, 0x6a5f4c));
    k.figure(0, -2.8, 27.6, 6, S, C); for (const [x, h] of [[-3.4, 4.4], [3.4, 4.4], [-6.8, 3.2], [6.8, 3.2], [-10, 2.2], [10, 2.2]]) k.figure(x, -2.8, 27.6, h, S, C); k.box(-20.3, 20.3, -1, 1, 36, 38, S, C); k.band([[-20.3, 1], [-20.3, -1], [20.3, -1], [20.3, 1]], 37.4, CORNICE(1), S, C, 1);
  });
} };

MON[1001020] = { at: [-2616.55, -7017.4, -36.4], solid: [[-14.2, 14.2, -35.2, 27.6]], drop: () => true, make(k) { // Federal Hall: Doric temple, steps and Washington
  const C = 0xcfc9bc, S = M.stone, W = 27, y0 = -28.6, y1 = 27.6, z = 5.4, h = 9.9;
  k.box(-W / 2 - .7, W / 2 + .7, y0, y1, -1, z, M.ashlar, C); k.walls(rect(-W / 2 + .6, W / 2 - .6, y0 + 4.4, y1 - 4.4), z, z + h, {}); k.box(-W / 2 - .3, W / 2 + .3, y0 + .3, y1 - .3, z + h, z + h + 2.6, S, C, 1);
  for (const [y, r] of [[y0, 0], [y1, 180]]) k.at(0, y, 0, r, () => { for (let i = 0; i < 8; i++) k.column(-W / 2 + .9 + i * (W - 1.8) / 7, 1.4, z, h, .88, 'd', S, C); if (!k.far) for (let i = 0; i < 15; i++) { const x = -W / 2 + .5 + i * (W - 1) / 14; k.box(x - .42, x + .42, .15, .35, z + h + 1.2, z + h + 2.4, S, 0xbab4a7); } k.pediment(W + 1.4, 4.4, 1.2, z + h + 2.6, S, C, 0xc2bcae); for (const x of [-4.6, 0, 4.6]) k.box(x - 1.1, x + 1.1, 4.1, 4.6, z, z + (x ? 5 : 7), M.dark, 0x5b5044); });
  const a = W / 2 + .7, zr = z + h + 2.6; k.face([[a, y0 - .2, zr], [a, y1 + .2, zr], [0, y1 + .2, zr + 4.4], [0, y0 - .2, zr + 4.4]], M.slate, 0x9aa09a); k.face([[-a, y1 + .2, zr], [-a, y0 - .2, zr], [0, y0 - .2, zr + 4.4], [0, y1 + .2, zr + 4.4]], M.slate, 0x9aa09a);
  k.at(0, y0, 0, 0, () => { k.steps(W - 5, z, 18, .36, 0, S, 0xbdb7aa); for (const s of [-1, 1]) k.box(s * (W / 2 - .9) - 1.6, s * (W / 2 - .9) + 1.6, -6.6, 0, -1, z - 1.2, M.ashlar, C); k.box(-1.5, 1.5, -5.4, -2.6, -.5, 4.2, M.ashlar, 0xb5aea0); k.figure(0, -4, 4.2, 3.9, M.bronze, 0x3f3a30); k.rod([.5, -4.3, 6.6], [.9, -5.1, 6.4], .18, M.bronze, 0x3f3a30); });
} };

MON[1057391] = { at: [1363.75, 4768.2, -21.1], solid: [[-13.6, 13.6, -13.6, 13.6], [-8.9, 8.9, -24.7, -13]], drop: () => true, make(k) { // Grant's Tomb
  const C = 0xd2cdc2, S = M.stone, H = 13.6; k.box(-H, H, -H, H, -1, 20, M.ashlar, C); k.band(rect(-H, H, -H, H), 1.4, CORNICE(.6), S, C); k.band(rect(-H, H, -H, H), 17.4, CORNICE(1.3), S, C); k.box(-H + .4, H - .4, -H + .4, H - .4, 20, 21.6, S, C);
  for (let r = 0; r < 4; r++) k.at(0, 0, 0, r * 90, () => { for (let i = 0; i < 6; i++) { const x = -11.4 + i * 4.56; k.box(x - .7, x + .7, -H - .35, -H, 2.6, 17.4, S, C); } for (const x of [-6.8, 0, 6.8]) if (r) k.box(x - 1, x + 1, -H - .12, -H, 11, 14.5, M.glass, GLASS); });
  k.at(0, -H, 0, 0, () => { for (let i = 0; i < 6; i++) k.column(-7.4 + i * 2.96, -6.2, 2.4, 9.4, .82, 'd', S, C); for (const x of [-7.4, -4.4, 4.4, 7.4]) k.column(x, -3, 2.4, 9.4, .82, 'd', S, C); k.box(-8.9, 8.9, -7.5, 0, -1, 2.4, M.ashlar, C); k.box(-8.9, 8.9, -7.4, 0, 11.8, 14.6, S, C, 1); k.band([[-8.9, 0], [-8.9, -7.4], [8.9, -7.4], [8.9, 0]], 14, CORNICE(.9), S, C, 1); k.steps(16, 2.4, 9, .4, -7.5, S, C, .4); k.box(-1.6, 1.6, -.3, 0, 2.4, 8.4, M.bronze, BRONZE); k.box(-2.6, 2.6, -1, 0, 15.4, 18.4, S, C); k.at(0, -1, 16.4, 0, () => k.text('LET US HAVE PEACE', .5, .08, M.bronze, 0x6a6250)); });
  k.lathe(0, 0, [[11.4, 21.6], [11.4, 24.2], [10.4, 24.4], [8.6, 24.4], [8.6, 33.4]], 36, S, C, { open: 1 }); const n = k.far ? 12 : 24; for (let i = 0; i < n; i++) { const a = i / n * TAU; k.column(Math.cos(a) * 10, Math.sin(a) * 10, 24.4, 8.4, .52, 'i', S, C); } if (!k.far) for (let i = 0; i < 24; i++) k.at(0, 0, 0, (i + .5) * 15, () => k.box(-.65, .65, -8.75, -8.5, 26, 31, M.glass, GLASS));
  k.lathe(0, 0, [[8.6, 32.8], [11, 32.8], [11, 34.2], [11.6, 34.6], [11.6, 35.2], [9.2, 35.4], [9.2, 37.6], [9.7, 37.9], [9.7, 38.4]], 36, S, C); const P = [[9.2, 38.4]]; for (let i = 0; i < 9; i++) P.push([lerp(9.0, 2.2, (i + 1) / 9), 38.4 + i * .95 + .2], [lerp(9.0, 2.2, (i + 1) / 9), 39.35 + i * .95]); k.lathe(0, 0, P, 32, S, C); k.lathe(0, 0, [[1.6, 46.5], [1.9, 47.3], [.6, 48]], 12, S, C);
} };

MON[1088400] = { at: [-1506.75, -4363.4, -32.8], solid: [[-9.45, -4.57, -3.4, 3.4], [4.57, 9.45, -3.4, 3.4]], drop: () => true, make(k) { // Washington Square Arch
  const C = 0xcfc8b7, S = M.stone, W = 9.45, D = 3.1, H = 23.5;
  for (const r of [0, 180]) k.at(0, 0, 0, r, () => {
    const o = opening(-4.57, 4.57, -.5, 9.75, 'r', 20); k.slab([[-W, -.5], [-4.57, -.5], [-4.57, 9.75], ...o.slice(3, -1).reverse(), [4.57, 9.75], [4.57, -.5], [W, -.5], [W, H - 2.4], [-W, H - 2.4]], -D, 0, M.ashlar, C);
    k.slab(opening(-5.3, 5.3, 9.3, 9.75, 'r', 20).filter((p, i) => i > 1).concat([[-5.3, 9.3], [5.3, 9.3]]).slice(0, -2).concat([[-5.3, 9.75], [-4.6, 9.75], ...opening(-4.6, 4.6, 0, 9.75, 'r', 20).slice(3, -1).reverse(), [4.6, 9.75]]), -D - .28, -D, S, C); // archivolt
    for (const s of [-1, 1]) { k.box(s * 7 - 2.45, s * 7 + 2.45, -D - .55, -D, -.5, 1.9, M.ashlar, C); k.box(s * 7 - 2.3, s * 7 + 2.3, -D - .45, -D, 9.1, 9.8, S, C); if (r === 180) { k.box(s * 7 - 1.4, s * 7 + 1.4, -D - 1.5, -D, 1.9, 2.8, S, C); k.figure(s * 7, -D - .75, 2.8, 4.8, S, C); } for (const u of [-2.2, 2.2]) k.box(s * 7 + u - .25, s * 7 + u + .25, -D - .2, -D, 1.9, 15.2, S, C); k.slab(circle(1.25, 18, s * 6.6, 13), -D - .22, -D, S, 0xd6d0c2); for (let i = 0; i < 8 && !k.far; i++) { const a = i / 8 * TAU; k.ball(s * 6.6 + Math.cos(a) * 1.05, -D - .2, 13 + Math.sin(a) * 1.05, .2, S, C, 6); } }
    k.slab([[-.6, 13.6], [.6, 13.6], [.85, 15.6], [-.85, 15.6]], -D - .8, -D, S, C); if (!k.far) { line(13, -8.4, 8.4, (x, i) => { k.ball(x, -D - .15, 16.9, i % 2 ? .3 : .42, S, C, 6); }); line(36, -9.6, 9.6, x => k.box(x - .13, x + .13, -D - .62, -D, 17.75, 18.05, S, C, 1)); }
    k.at(0, -D - .1, 20.5, 0, () => { k.text('LET US RAISE A STANDARD TO WHICH THE', .5, .075, M.bronze, 0x8a8270); }); k.at(0, -D - .1, 19.7, 0, () => { k.text('WISE AND THE HONEST CAN REPAIR', .5, .075, M.bronze, 0x8a8270); });
  });
  const R = rect(-W, W, -D, D); k.band(R, 15.7, CORNICE(.5), S, C); k.band(R, 17.5, CORNICE(1), S, C); k.band(R, 21, CORNICE(1.1), S, C); k.box(-W + .3, W - .3, -D + .3, D - .3, 21.4, H - .4, S, C); k.band(rect(-W + .3, W - .3, -D + .3, D - .3), H - .9, CORNICE(.4), S, C);
} };

/* ---------- Modern icons ---------- */
MON[1046946] = { at: [1715, 1387, 5.4], drop: z => z < 35, make(k) { // Guggenheim Museum
  const C = 0xdad5c8, S = M.concrete, DK = 0x2b3236, X = -2.4, Y = -11.6, far = k.far;
  // rotunda: one ribbon climbing outward as it winds, dark skylight strip under each turn
  const n = far ? 40 : 84, T = 4, z0 = 6.2, pitch = 4.35, ri = t => 13.0 + t * 1.02, H = 3.45, rows = [[], [], [], [], [], []];
  for (let i = 0; i <= n * T / 1; i++) { const t = i / n, a = -t * TAU, r = ri(t), z = z0 + t * pitch, c = Math.cos(a), s = Math.sin(a), top = Math.min(z + H, z0 + (T - .45) * pitch + H), p = (q, h) => [X + c * q, Y + s * q, h]; rows[0].push(p(r - 1.6, z - .9)); rows[1].push(p(r - .95, z - .9)); rows[2].push(p(r - .95, z)); rows[3].push(p(r, z + .02)); rows[4].push(p(r + .32, top)); rows[5].push(p(r - 1.2, top)); }
  const strip = (a, b, m, c, sm) => { const A = rows[a].slice().reverse(), B = rows[b].slice().reverse(); k.grid([A, B], m, c, { closed: false, smooth: sm }); }; strip(1, 2, M.glass, DK); strip(2, 3, S, 0xbdb8ab); strip(3, 4, S, C); strip(4, 5, S, C);
  k.prism([[8.6, -15.6], [18.8, -13.6], [18.8, -9.6], [8.6, -7.4]], 9.4, 28.8, S, C); k.prism([[-1.8, 3.2], [3.6, -.6], [5.9, 3.4], [.6, 7.1]], 9.4, 28.8, S, C); // stair towers
  k.lathe(X, Y, [[12.4, -.6], [12.4, 6.2]], 40, S, C, { open: 1 }); k.lathe(X, Y, [[11.6, 5], [13.2, 24], [13.2, 26.2]], 40, S, C, { topCol: 0xcfcabd }); k.lathe(X, Y, [[9.6, 26.2], [9.6, 27], [8.8, 27.3]], 24, S, C); k.lathe(X, Y, [[8.9, 27.2], [7.4, 29.0], [4.4, 30.3], [1.2, 30.8]], 24, M.mirror, 0x9db0b6, { flat: 1 }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.rod([X + Math.cos(a) * 8.9, Y + Math.sin(a) * 8.9, 27.3], [X + Math.cos(a) * 1.2, Y + Math.sin(a) * 1.2, 30.9], .16, S, C, 4); }
  // long band over the entrance, tying the rotunda to the small rotunda on the north
  const B = [[-20.4, -14], [-18.6, -26], [-10, -29.4], [2, -28], [6, -20], [14, 6], [13, 24], [4.6, 30], [-3, 26.5], [-9.6, 14], [-17, 1]]; const round = (P, r) => P.flatMap((p, i) => { const a = P[(i - 1 + P.length) % P.length], b = P[(i + 1) % P.length], u = (q) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), t = Math.min(r, L / 2) / L; return [lerp(p[0], q[0], t), lerp(p[1], q[1], t)]; }, s = u(a), e = u(b); return [0, .25, .5, .75, 1].map(t => [(1 - t) ** 2 * s[0] + 2 * t * (1 - t) * p[0] + t * t * e[0], (1 - t) ** 2 * s[1] + 2 * t * (1 - t) * p[1] + t * t * e[1]]); });
  const BR = round(B, 7); k.prism(BR, 5.6, 9.4, S, C, { bottom: 1, topCol: 0xcfcabd }); k.prism(BR.map(p => [p[0] * .86 + .2, p[1] * .9]), -.6, 5.6, S, 0xd6d1c4); k.band(BR, 9.2, [[0, 0], [.35, .1], [.35, .5], [-.3, .5]], S, C);
  const mx = 6.4, my = 21.6; for (const [r, a, b] of [[7.4, 9.4, 10.6], [8.2, 10.6, 13.4], [6.6, 13.4, 14.2], [7.2, 14.2, 17]]) k.lathe(mx, my, [[r, a], [r, b]], 36, r === 7.4 || r === 6.6 ? M.glass : S, r === 7.4 || r === 6.6 ? DK : C, { topMat: S, topCol: 0xcfcabd }); k.prism(circle(6, 6, mx, my), 17, 20.4, S, C);
  { const n = BR.length, i0 = BR.findIndex((p, i) => i > n / 2 && p[1] < 7), run = []; for (let i = i0; i < n + 4; i++) run.push(BR[i % n]); k.textAlong(run, 6.5, 'THE SOLOMON R GUGGENHEIM MUSEUM', .95, .15, M.bronze, 0x5a5448); }
} };

MON[1089309] = { at: [-2717.6, -6550, -39.7], drop: () => true, make(k) { // The Oculus: white ribs and two wings
  const W = 0xf0f1ef, S = M.white, L = 53, n = k.far ? 26 : 52; const wd = x => 17.2 * Math.pow(Math.max(0, 1 - (x / L) ** 2), .62) + .6, hz = x => 29 * Math.pow(Math.max(.02, 1 - (x / (L + 6)) ** 2), .55), wing = x => 1 - Math.pow(Math.abs(x) / L, 2.4);
  const g = [[], []]; for (let i = 0; i <= n; i++) { const x = lerp(-L, L, i / n), w = wd(x), h = hz(x); for (const s of [-1, 1]) { const q = t => [x, s * (w * Math.pow(Math.cos(t * Math.PI / 2), .8) * (1 - .06 * t) + 1.1 * t), h * Math.sin(t * Math.PI / 2)], P = [0, .2, .4, .6, .8, 1].map(q); g[s < 0 ? 0 : 1].push(P);
      for (let j = 0; j < 5; j++) { const a = P[j], b = P[j + 1], t = .30, dep = .85 - j * .07, dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dy, dz) || 1, ny = -s * 0 + dz / l * s, nz = -dy / l * s, o = (p, e) => [p[0], p[1] + ny * e, p[2] + nz * e], A = [a[0] - t, a[1], a[2]], face = (x0, sgn) => { const F = [[x0, ...o(a, 0).slice(1)], [x0, ...o(a, dep).slice(1)], [x0, ...o(b, dep).slice(1)], [x0, ...o(b, 0).slice(1)]]; k.face(sgn * s > 0 ? F : F.reverse(), S, W); }; face(x - t, -1 * 1); face(x + t, 1); const T = [[x - t, ...o(a, dep).slice(1)], [x + t, ...o(a, dep).slice(1)], [x + t, ...o(b, dep).slice(1)], [x - t, ...o(b, dep).slice(1)]]; k.face(s > 0 ? T.slice().reverse() : T, S, W); }
      const f = wing(x); if (f > .02) { const a = P[3], tip = [x * 1.0, s * (w * .62 + 13.5 * f + 2), h * .80 + 6 + 13.5 * f], mid = [x, lerp(a[1], tip[1], .45), lerp(a[2], tip[2], .62)]; k.rod(a, mid, .34, S, W, 5, .30); k.rod(mid, tip, .30, S, W, 5, .10); if (i < n) { const x2 = lerp(-L, L, (i + 1) / n), f2 = wing(x2); if (f2 > .02) { const P2h = hz(x2), m2 = [x2, s * (wd(x2) * .62 + 13.5 * f2 + 2), P2h * .80 + 6 + 13.5 * f2]; k.rod(tip, m2, .16, S, W, 4); } } } } }
  for (const s of [0, 1]) { const R = Array.from({ length: 6 }, (_, j) => g[s].map(P => [P[j][0], P[j][1] * .985, P[j][2] * .985])); k.grid(s ? R.map(r => r.slice().reverse()) : R, M.mirror, 0x6f8792, { closed: false }); }
  k.prism(circle(1, 40).map(p => [p[0] * (L + 2.5), p[1] * 19.4]), -.8, .25, M.stone, 0xe6e4de);
} };

MON[1000002] = { at: [-5518.6, -9023.6, 32.9], drop: z => z > 15.4, make(k) { // Statue of Liberty
  const G = 0xb9a688, V = VERD, S = M.rock, C = M.copper;
  k.at(0, 0, 0, 0, () => {
    k.box(-16, 16, -16, 16, 11, 15.9, M.ashlar, 0xc2b7a2); const sq = (a, b, z0, z1, m = S) => k.grid([rect(-a, a, -a, a).map(p => [...p, z0]), rect(-b, b, -b, b).map(p => [...p, z1])], m, G, { smooth: false });
    sq(12.2, 12.0, 15.9, 17.6); sq(11.6, 11.4, 17.6, 19.4, M.ashlar); sq(11.7, 11.7, 19.4, 21.8, M.ashlar); sq(11.4, 10.2, 21.8, 24.2, M.stone); sq(10.1, 9.7, 24.2, 28.6); sq(9.9, 9.9, 28.6, 29.2, M.stone);
    for (let r = 0; r < 4; r++) k.at(0, 0, 0, r * 90, () => { line(9, -9.4, 9.4, x => k.slab(circle(.95, 12, x, 20.6), -11.95, -11.6, M.stone, G)); // shields
      k.box(-9.7, -5.3, -9.7, -6, 29.2, 37, S, G); k.box(5.3, 9.7, -9.7, -6, 29.2, 37, S, G); k.box(-5.3, 5.3, -7.4, -6, 29.2, 37, M.dark, 0x6a5c48); for (const x of [-3.2, 0, 3.2]) k.box(x - .62, x + .62, -9.4, -8, 29.2, 36.2, M.stone, G); k.box(-5.3, 5.3, -9.5, -7, 35.8, 37, M.stone, G, 1); });
    const Q = a => rect(-a, a, -a, a); k.band(Q(9.7), 36.8, [[0, 0], [.6, .5], [1.2, .9], [1.3, 1.5], [0, 1.5]], M.stone, G); k.box(-11, 11, -11, 11, 38, 38.4, M.stone, G); for (let r = 0; r < 4; r++) k.at(0, 0, 0, r * 90, () => { k.box(-11, 11, -11, -10.6, 38.4, 39.7, M.stone, G); }); k.box(-8.6, 8.6, -8.6, 8.6, 38.4, 41.8, M.ashlar, G); k.band(Q(8.6), 41.3, CORNICE(.6), M.stone, G);
  });
  k.at(0, 0, 42.4, 0, () => {
    k.box(-6.4, 6.4, -6.2, 6.2, 0, .55, C, V); const n = k.far ? 24 : 96, zs = []; for (let z = 0; z <= 28.4; z += k.far ? 2.4 : .75) zs.push(z);
    const key = [[0, 5.2, 4.7, .2, 0], [1.4, 5.0, 4.4, .2, 0], [6, 4.7, 4.0, .2, .1], [11, 4.55, 3.85, .2, .1], [15, 4.65, 3.75, .1, .1], [19, 4.75, 3.6, .1, 0], [22, 4.55, 3.35, 0, 0], [25, 4.6, 3.05, 0, .1], [27, 4.2, 2.6, 0, .1], [28.4, 2.7, 2.0, 0, .1]];
    const at = z => { let i = 0; while (i < key.length - 2 && key[i + 1][0] < z) i++; const a = key[i], b = key[i + 1], t = Math.min(1, (z - a[0]) / (b[0] - a[0])), s = t * t * (3 - 2 * t); return a.map((v, j) => lerp(v, b[j], s)); };
    k.grid(zs.map(z => { const [, rx, ry, cx, cy] = at(z); return Array.from({ length: n }, (_, i) => { const t = i / n * TAU, c = Math.cos(t), s = Math.sin(t), low = Math.max(0, 1 - z / 17), up = z > 5 && z < 27.5 ? Math.sin((z - 5) / 22.5 * Math.PI) : 0, f = 1 + .075 * low * Math.sin(t * 13 + z * .05) + .04 * (low + .12) * Math.sin(t * 27 + 1.3) + .045 * up * Math.sin((c * 2.1 - z * .42 + s * .6) * 3.1) + .05 * Math.exp(-(((c * 5 + (z - 13) * .55) / 1.6) ** 2)) * (s < .3 ? 1 : 0); return [cx + c * rx * f, cy + s * ry * f, .5 + z]; }); }), C, V);
    k.rod([4.7, -1.2, 19.6], [3.7, -2.7, 9.6], 1.55, C, V, 12, .5); k.rod([3.6, -2.2, 20.4], [2.5, -3.3, 12.2], 1.3, C, V, 10, .5); k.rod([-3.6, -2.2, 25.4], [3.9, -2.4, 13.6], .95, C, V, 10, .8); k.rod([-3.5, -2.6, 22.6], [3.4, -3.1, 11.4], .6, C, V, 8, .5);
    k.lathe(0, .1, [[4.5, 27.2], [3.4, 28.3], [2.2, 29.1], [1.5, 29.9], [1.35, 31.4]], 20, C, V, { soft: 1, open: 1 });
    k.at(0, -.1, 32.3, 0, () => { k.ball(0, 0, 0, 1.72, C, V, 20, 1.08, 1.42); k.ball(0, .75, .1, 1.75, C, V, 14, 1.05, 1.15); for (let i = 0; i < 7; i++) k.ball(-1.5 + i * .5, .5 - Math.cos((i - 3) * .5) * 1.75, 1.35, .42, C, V, 6); k.rod([0, -1.75, .45], [0, -2.12, -.35], .2, C, V, 6, .3); k.rod([-.42, -1.66, -.95], [.42, -1.66, -.95], .13, C, V, 6); for (const s of [-1, 1]) { k.rod([s * .28, -1.68, .52], [s * 1.0, -1.42, .5], .17, C, V, 6, .1); k.rod([s * .95, -.6, .6], [s * 1.35, .1, -1.9], .42, C, V, 6, .3); }
      k.lathe(0, 0, [[1.95, 1.35], [2.12, 1.4], [2.2, 2.35], [1.9, 2.4]], 24, C, V, { open: 1 }); k.lathe(0, 0, [[1.95, 2.3], [1.2, 2.9], [.05, 3.2]], 16, C, V, { soft: 1, open: 1 }); if (!k.far) for (let i = 0; i < 13; i++) { const a = (-90 + (i - 6) * 13) * Math.PI / 180; k.at(Math.cos(a) * 2.1, Math.sin(a) * 2.1, 1.6, a * 180 / Math.PI + 90, () => k.box(-.13, .13, -.1, .1, 0, .5, M.crown, 0x2a302e)); }
      for (let i = 0; i < 7; i++) { const a = (i - 3) * 27 * Math.PI / 180, x = Math.sin(a), z = Math.cos(a); k.rod([x * 2.0, -.2 - z * .7, 2.2 + z * .5], [x * 5.3, -1.0 - z * 1.0, 3.2 + z * 3.6], .26, C, V, 4, .03); } });
    const TX = -6.9, TY = -1.4; k.rod([-3.0, 0, 26.4], [-5.2, -.5, 31.2], 2.0, C, V, 12, 1.6); k.ball(-3.1, 0, 26.2, 2.1, C, V, 12); k.rod([-5.1, -.5, 30.8], [-6.5, -1.1, 37.4], 1.35, C, V, 12, .78); k.rod([-3.4, .5, 26.6], [-5.6, -.1, 30.6], 2.3, C, V, 10, 1.75); k.ball(-6.65, -1.2, 37.9, .92, C, V, 10);
    k.lathe(TX, TY, [[.42, 36.6], [.5, 38.6], [.75, 39.6], [1.5, 40.6], [2.0, 40.8], [2.0, 41.1]], 16, C, V); k.lathe(TX, TY, [[1.95, 41.1], [1.95, 42.1], [1.85, 42.1], [1.85, 41.1]], 16, C, V, { open: 1 }); k.lathe(TX, TY, [[1.0, 41.1], [1.25, 42.4], [1.0, 42.7]], 14, C, V); k.lathe(TX, TY, [[.9, 42.7], [1.25, 43.6], [.95, 44.8], [.4, 46.0], [.05, 46.8]], 12, M.gold, GOLD, { soft: 1 }); k.lathe(TX, TY, [[.7, 43], [.3, 44.4]], 6, M.lamp, 0xffb54a);
    k.rod([3.6, 0, 26.2], [5.2, .2, 20.4], 1.75, C, V, 12, 1.5); k.ball(3.5, 0, 26, 1.9, C, V, 12); k.rod([5.2, .2, 20.6], [4.9, -3.4, 18.9], 1.35, C, V, 10, .75); k.ball(5.1, .2, 20.4, 1.6, C, V, 10);
    k.at(5.5, -3.2, 18.6, 34, () => k.box(-2.05, 2.05, -.3, .3, 0, 7.2, C, 0x86b9a4, 1), 1, -9, 12);
  });
} };

MON[1081022] = { at: [-468, 260, -29.2], make(k) { // Metropolitan Opera House: five arches on the plaza
  const C = 0xd6cebd, S = M.stone; k.at(77.2, 2.85, 0, 90, () => {
    const W = 25.9, xs = [-20.4, -10.2, 0, 10.2, 20.4], w = 4.55, h = xs.map(x => opening(x - w, x + w, 0, 22.4, 'r', 18)); k.slab([[-W, 0], ...h.flatMap((o, i) => [[xs[i] - w, 0], [xs[i] - w, 22.4], ...o.slice(3, -1).reverse(), [xs[i] + w, 22.4], [xs[i] + w, 0]]), [W, 0], [W, 29.6], [-W, 29.6]], -7, -5.6, S, C, { back: 1 });
    k.box(-W, W, -7, 0, 28.6, 29.8, S, C, 1); for (const x of [-W, W - .8]) k.box(x, x + .8, -6, 0, 0, 29, S, C);
    k.box(-W + .5, W - .5, -.5, -.2, 0, 28.6, M.glass, 0x8a6f4a); for (let i = -14; i <= 14; i++) k.box(i * 1.75 - .07, i * 1.75 + .07, -.75, -.45, 0, 28.6, M.bronze, 0x7a6a4c); for (const z of [5.2, 10.4, 15.6, 20.8]) k.box(-W + .5, W - .5, -.8, -.45, z, z + .35, M.white, C); if (!k.far) for (const x of [-15, -5, 5, 15]) k.ball(x, -1.6, 19, .8, M.lamp, 0xffd9a0, 8);
    k.box(-W - 1, W + 1, -10, 0, -.6, .35, S, C);
  });
} };
const theater = (at, x0, x1, y0, y1, H, sides, inset, step) => ({ at, drop: z => z < H + 1.2 && z > H - 1.2, make(k) {
  const C = 0xd2cbbb, S = M.stone; k.walls(rect(x0 + inset, x1 - inset, y0 + inset, y1 - inset), 0, H - 1.6, {}); k.box(x0, x1, y0, y1, H - 1.8, H, S, C, 1); k.box(x0, x1, y0, y1, -.6, .3, S, C);
  for (const r of sides) { const q = r % 180 ? y1 - y0 : x1 - x0, d = r === 0 ? -y0 : r === 180 ? y1 : r === 90 ? x1 : -x0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; k.at(r % 180 ? 0 : cx, r % 180 ? cy : 0, 0, r, () => { const n = Math.round(q / step); for (let i = 0; i <= n; i++) { const x = lerp(-q / 2 + .7, q / 2 - .7, i / n); k.slab([[x - .32, .3], [x + .32, .3], [x + .85, H * .45], [x + .5, H - 1.8], [x - .5, H - 1.8], [x - .85, H * .45]], -d, -d + 1.5, S, C, { back: 1 }); } }); }
} });
MON[1081023] = theater([-319, 256, -29.1], -28.9, 30.2, -40.5, 38.4, 22.8, [0, 90, 180, -90], 4.6, 6.6);
MON[1028831] = theater([-384, 138, -29], -29.5, 29.8, -36.4, 43.1, 21.9, [180], 3.2, 5.4);

MON[1083862] = { at: [-3, -1188, -28.5], make(k) { // Radio City Music Hall: marquee and neon
  const GD = 0x8a6a36, RED = 0xff2d1c, BLU = 0x2f7dff, x0 = -34.7, y0 = -31.4;
  const mar = (len) => { k.box(0, len, -4.4, .2, 6, 8.6, M.bronze, GD, 1); for (const [z, c] of [[6.15, RED], [7.05, 0xffc46a], [8.35, BLU]]) k.box(-.1, len, -4.55, -4.4, z, z + .14, M.lamp, c); k.box(0, len, -4.3, 0, 5.85, 6, M.lamp, 0xffe2b0, 1); };
  k.at(x0, y0 + 1, 0, -90, () => k.at(-46, 0, 0, 0, () => { mar(46); k.at(23, -4.55, 7.2, 0, () => k.text('RADIO CITY MUSIC HALL', 1.0, .16, M.lamp, RED)); })); k.at(x0 - .2, y0, 0, 0, () => { mar(42); k.at(21, -4.55, 7.2, 0, () => k.text('RADIO CITY MUSIC HALL', 1.0, .16, M.lamp, RED)); });
  const blade = (x, y, r) => k.at(x, y, 0, r, () => { k.box(-.45, .45, -4.2, 0, 9.4, 27.5, M.bronze, GD, 1); for (const s of [90, -90]) k.at(s > 0 ? .47 : -.47, -2.1, 0, s, () => { 'RADIO CITY'.split('').forEach((c, i) => c !== ' ' && k.at(0, 0, 25.4 - i * 1.7, 0, () => k.text(c, 1.35, .22, M.lamp, RED, { d: .1 }))); for (const e of [-1.85, 1.75]) k.box(e, e + .1, -.1, 0, 9.6, 27.3, M.lamp, BLU); }); });
  blade(x0, y0 + 12, -90); blade(x0, y0 + 48, -90); blade(x0 + 34, y0, 0);
} };

MON[1082908] = { at: [-1206, -2222, 36.9], make(k) { // Madison Square Garden: roof cap and sign
  k.lathe(4.3, -3.9, [[47.6, 43.6], [47.6, 44.8], [46.6, 44.8], [9, 41.8], [9, 46], [7, 47.4]], 64, M.concrete, 0xb8ab95);
  for (const [a, d] of [[24, 70], [204, 65.6]]) k.at(4.3, -3.9, 0, a, () => { k.at(0, -d, 28, 0, () => { k.box(-17, 17, -.5, 4, -1.4, 5.6, M.bronze, 0x26282b, 1); k.at(0, -.5, 2.9, 0, () => k.text('MADISON SQUARE', 1.9, .3, M.lamp, 0xf2f5ff)); k.at(0, -.5, .1, 0, () => k.text('GARDEN', 1.9, .3, M.lamp, 0xf2f5ff)); }); });
} };

MON[1028714] = { at: [360, 832, -29], drop: (z, x, y, a) => z > 100, make(k) { // The San Remo: round temples on both towers
  const C = 0xd6c5a4; for (const y of [8.4, -22.9]) k.at(-3.3, y, 0, 0, () => { k.lathe(0, 0, [[5.6, 97], [5.6, 99.2], [6, 99.4], [6, 100.2]], 24, M.stone, C); k.lathe(0, 0, [[3.3, 100.2], [3.3, 109]], 16, M.stone, C, { open: 1 }); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; k.column(Math.cos(a) * 4.8, Math.sin(a) * 4.8, 100.2, 8, .5, 'c', M.stone, C); } k.lathe(0, 0, [[3.3, 108.2], [5.6, 108.2], [5.6, 109.8], [6.1, 110.2], [6.1, 110.7], [4.6, 111], [3.7, 113]], 24, M.stone, C); k.lathe(0, 0, [[2.6, 113], [2.4, 117]], 12, M.stone, C, { open: 1 }); k.lathe(0, 0, [[3.1, 117], [2.6, 118.2], [1, 120], [.4, 121.4], [.1, 124]], 14, M.copper, 0x7fa892); for (const a of [45, 135, 225, 315]) k.at(0, 0, 0, a, () => { k.lathe(0, -7.6, [[.7, 96], [.5, 98.4], [.75, 99.4], [.2, 101]], 8, M.stone, C); }); });
} };

MON[1001394] = { at: [-2047, -6386, 18.8], drop: z => z > 126 && z < 131 ? 114 : z > 139.8, make(k) { // Municipal Building: lantern tiers and the gilded Civic Fame
  const C = 0xd3cab8, S = M.stone; k.at(-12.8, -3.4, 0, 0, () => {
    k.lathe(0, 0, [[7.4, 139.6], [7.4, 141], [6.8, 141.2]], 28, S, C); k.lathe(0, 0, [[4.4, 141], [4.4, 153.4]], 20, S, 0xbfb6a4, { open: 1 }); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; k.column(Math.cos(a) * 6, Math.sin(a) * 6, 141.2, 11, .55, 'c', S, C); } k.lathe(0, 0, [[4.4, 152.2], [6.9, 152.2], [6.9, 154], [7.4, 154.5], [7.4, 155.1], [5.2, 155.3], [5.0, 157]], 28, S, C);
    k.lathe(0, 0, [[2.6, 157], [2.6, 163]], 14, S, 0xbfb6a4, { open: 1 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.column(Math.cos(a) * 3.6, Math.sin(a) * 3.6, 157, 6, .4, 'c', S, C); } k.lathe(0, 0, [[2.6, 162.6], [4.3, 162.6], [4.3, 163.8], [4.6, 164.2], [3, 165], [1.4, 167], [1.3, 168.6]], 20, S, C); k.figure(0, 0, 168.6, 7.6, M.gold, GOLD); k.rod([1, 0, 174.6], [2, -.3, 176.8], .22, M.gold, GOLD); });
  for (const [x, y] of [[1, -5], [-11.3, 9.4], [-26.4, -1.8], [-14.4, -16.1]]) { k.lathe(x, y, [[3.2, 114], [3.2, 118]], 14, S, C); k.lathe(x, y, [[1.6, 118], [1.6, 126]], 10, S, 0xbfb6a4, { open: 1 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.column(x + Math.cos(a) * 2.6, y + Math.sin(a) * 2.6, 118, 7, .32, 'c', S, C); } k.lathe(x, y, [[1.6, 125], [3.1, 125], [3.1, 126.2], [3.3, 126.6], [2.2, 127.4], [1.2, 129.4], [.4, 130.4], [.1, 132.4]], 16, S, C); }
} };

MON[1001007] = { at: [-2405, -7112, -28.9], make(k) { // 70 Pine: glass lantern and stainless spire
  k.at(11, -.6, 0, 0, () => { k.lathe(0, 0, [[4.2, 258.8], [4.0, 262], [3.2, 262.4], [2.8, 266], [1.4, 268]], 8, M.crown, 0xc9d3d8, { off: .5, flat: 1 }); k.lathe(0, 0, [[.8, 268], [.35, 276], [.05, 290]], 8, M.steel, STEEL); });
} };

MON[1090391] = { at: [-1935, -1858, -28.9], drop: () => true, make(k) { // Vessel: 16 storeys, five landings to a storey, two flights up from each
  const L = 16, H = 46 / L, C = 0xb06f52, TOP = 0x5d5a57, RAIL = 0xb9aca2, pitch = TAU / 10, P = (r, a, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
  const ro = z => 7.6 + 15.3 * Math.pow(clamp01(z / 46), .82), wd = z => lerp(2.0, 3.3, clamp01(z / 46)), half = i => { const r = ro(i * H) - 1.2; return Math.max(1.1 / r, (pitch - 4.9 / r) / 2); };
  // a walkway along [angle, height] points: dark treads on top, a folded copper trough below, a steel handrail on each side
  const way = (Q, steps) => {
    const R = Q.map(([a, z]) => { const o = ro(z), i = o - wd(z), m = (o + i) / 2; return [P(o, a, z + .16), P(o + .05, a, z - .42), P(o - .55, a, z - .88), P(m, a, z - 1.02), P(i + .55, a, z - .88), P(i - .05, a, z - .42), P(i, a, z + .16)]; });
    k.grid(R, M.rose, C, { closed: false, smooth: false }); k.grid(R.map(r => [r[6], r[0]]), M.concrete, TOP, { closed: false, smooth: false });
    for (const [r, f] of [[R[0], 0], [R[R.length - 1], 1]]) k.face(f ? r.slice(0, 7) : r.slice(0, 7).reverse(), M.rose, C);
    if (k.far) return;
    for (const e of [0, 6]) for (let j = 0; j + 1 < R.length; j++) { const a = R[j][e], b = R[j + 1][e]; k.rod([a[0], a[1], a[2] + .98], [b[0], b[1], b[2] + .98], .035, M.steel, RAIL, 4); if (!steps || !j) k.rod(a, [a[0], a[1], a[2] + .98], .025, M.steel, RAIL, 3); }
    if (steps) { const [a0, z0] = Q[0], [a1, z1] = Q[Q.length - 1], n = 16; for (let s = 0; s < n; s++) { const u = lerp(a0, a1, s / n), v = lerp(a0, a1, (s + 1) / n), z = lerp(z0, z1, s / n) + .2, t = z + H / n, o = ro(z) - .12, i = o - wd(z) + .24, up = v > u ? [[P(i, u, z), P(o, u, z), P(o, u, t), P(i, u, t)], [P(i, u, t), P(o, u, t), P(o, v, t), P(i, v, t)]] : [[P(o, u, z), P(i, u, z), P(i, u, t), P(o, u, t)], [P(o, u, t), P(i, u, t), P(i, v, t), P(o, v, t)]]; k.face(up[0], M.stone, 0x3f3d3b); k.face(up[1], M.stone, 0x8d8780); } }
  };
  for (let i = 0; i <= L; i++) for (let j = 0; j < 5; j++) {
    const c = (j * 2 + i % 2) * pitch, h = half(i), z = i * H;
    if (i) { const n = k.far ? 2 : Math.max(2, Math.round(h * 2 * ro(z) / 2.4)); way(Array.from({ length: n + 1 }, (_, q) => [c - h + 2 * h * q / n, z])); }
    if (i < L) for (const s of [-1, 1]) { const a = c + s * h, b = c + s * (pitch - half(i + 1)); way((k.far ? [0, 1] : [0, .5, 1]).map(q => [lerp(a, b, q), z + H * q]), 1); }
  }
} };

MON[-1] = { at: [530, -742, -28.5], drop: () => true, make(k) { // Apple Fifth Avenue: the glass cube
  const a = 4.9, W = 0xdfe8ec; k.box(-a, a, -a, a, -.3, .12, M.stone, 0xcfd0ce); for (const x of [-a, -a / 3, a / 3, a]) for (const s of [-1, 1]) { k.rod([x, s * a, 0], [x, s * a, 10], .045, M.mirror, W, 4); k.rod([s * a, x, 0], [s * a, x, 10], .045, M.mirror, W, 4); k.rod([x, -a, 10], [x, a, 10], .045, M.mirror, W, 4); } for (const z of [3.33, 6.66, 10]) for (const s of [-1, 1]) { k.rod([-a, s * a, z], [a, s * a, z], .045, M.mirror, W, 4); k.rod([s * a, -a, z], [s * a, a, z], .045, M.mirror, W, 4); }
  k.at(0, 0, 7, 0, () => { k.ball(0, 0, 0, .95, M.lamp, 0xffffff, 14, .16, 1); k.at(.3, 0, 1.15, 0, () => k.ball(0, 0, 0, .3, M.lamp, 0xffffff, 8, .3, .6)); }); k.lathe(0, 0, [[2.2, .12], [2.2, .9]], 24, M.mirror, 0xa9bcc4, { open: 1 }); k.lathe(0, 0, [[1.1, .12], [1.1, 6]], 16, M.mirror, 0xc3d2d8);
} };

export { MON };
