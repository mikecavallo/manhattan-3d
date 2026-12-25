// The far West Side: the High Line from Gansevoort Street to 34th Street, and the Long Island Rail Road's yard at Hudson Yards.
// Deck, walkways, planting beds, old rails, columns and yard tracks follow the map. Plants, benches, people and which trains are in are made up.
import * as THREE from './lib/three.module.js';
import { addGlow, propMaterial, U } from './materials.js';
import { leaves } from './street.js';

const W1 = new THREE.Color(1, 1, 1);

const RX = -2470, RY = -3470, RW = 780, RH = 1930; // the area the deck height map covers, one cell a metre
export function makeWest({ scene, merge, box, cyl, blob, vcMat, leafMat, height, touch }) {
  let D = null, asked = null, grp = null, deck = null, sets = [], px = 1e9, py = 1e9, yard = null;
  const rnd = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
  const pat = (key, code, more) => addGlow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 }), 'west' + key, s => {
    if (more) more(s);
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {vec2 w=vec2(vWg.x,-vWg.z);float al=dot(w,vec2(.4847,.8747)),ac=dot(w,vec2(.8747,-.4847));${code}}`).replace('#include <common>', `#include <common>
      float wh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}`);
  });
  // long concrete planks that run with the path
  const walkMat = pat('walk', `if(w.y>-2010.&&w.y<-1845.&&w.x>-2225.){float q=al;al=ac;ac=q;}
      float r=floor(ac/.31),s=al/3.7+wh(vec2(r,3.))*7.,c=floor(s);vec2 f=vec2(fract(ac/.31)*.31,fract(s)*3.7),aa=fwidth(vec2(ac,al))+.002;
      float g=max(1.-smoothstep(.012,.012+aa.x,min(f.x,.31-f.x)),1.-smoothstep(.012,.012+aa.y,min(f.y,3.7-f.y)))*(1.-smoothstep(.06,.2,aa.x));
      diffuseColor.rgb*=(.86+.2*wh(vec2(r,c)))*(.93+.14*wn(w*9.))*(1.-.62*g);`);
  const bedMat = pat('bed', `float a=wn(w*1.7),b=wn(w*7.),c=wn(w*.23);vec3 k=mix(vec3(.105,.075,.05),mix(vec3(.13,.19,.06),vec3(.34,.27,.12),smoothstep(.35,.7,c)),smoothstep(.25,.6,a*.6+b*.4));diffuseColor.rgb=k*(.7+.6*b);`);
  const trackMat = pat('track', `float e=abs(vTu.y),st=fract(vTu.x/.61)*.61,fa=fwidth(vTu.x);float tie=(1.-smoothstep(.12,.12+fa+.01,abs(st-.305)))*(1.-smoothstep(1.28,1.31,e));tie=mix(tie,.4*(1.-step(1.3,e)),smoothstep(.15,.5,fa));
      vec3 b=vec3(.20,.18,.16)*(.6+.8*wn(w*11.))*(.8+.4*wn(w*.7));diffuseColor.rgb=mix(b,vec3(.30,.27,.24)*(.75+.4*wh(vec2(floor(vTu.x/.61),1.))),tie*.85);`,
    s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 tu;varying vec2 vTu;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTu=tu;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vTu;'); });
  trackMat.vertexColors = false;
  const grassMat = propMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide }, 'tuft');

  // ---- small geometry builders ----
  const soup = () => { const P = [], C = [], T = [], c = new THREE.Color(); return {
    tri(a, b, d, col) { c.set(col); for (const v of [a, b, d]) { P.push(v[0], v[2], -v[1]); C.push(c.r, c.g, c.b); } },
    quad(a, b, d, e, col) { this.tri(a, b, d, col); this.tri(a, d, e, col); },
    // a beam from a to b, w wide and from h0 to h1 above the line
    beam(a, b, w, h0, h1, col, ends) { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ox = -dy / L * w / 2, oy = dx / L * w / 2, q = (p, s, h) => [p[0] + ox * s, p[1] + oy * s, p[2] + h];
      this.quad(q(a, 1, h1), q(a, -1, h1), q(b, -1, h1), q(b, 1, h1), col); this.quad(q(a, -1, h0), q(b, -1, h0), q(b, -1, h1), q(a, -1, h1), col); this.quad(q(b, 1, h0), q(a, 1, h0), q(a, 1, h1), q(b, 1, h1), col); if (h0 > .5 || h0 < -.3) this.quad(q(a, -1, h0), q(a, 1, h0), q(b, 1, h0), q(b, -1, h0), col);
      if (ends) { this.quad(q(a, 1, h0), q(a, -1, h0), q(a, -1, h1), q(a, 1, h1), col); this.quad(q(b, -1, h0), q(b, 1, h0), q(b, 1, h1), q(b, -1, h1), col); } },
    uv(...t) { T.push(...t); },
    mesh(mat, cast = true) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('lamp', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3), 1)); if (T.length) g.setAttribute('tu', new THREE.Float32BufferAttribute(T, 2)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; grp.add(m); return m; }
  }; };
  const rings = p => p.map(r => { const o = []; for (let i = 0; i < r.length; i += 3) o.push([r[i] / 20, r[i + 1] / 20, r[i + 2] / 20]); return o; });
  const fill = (R, dz) => { const v = R.map(r => r.map(q => new THREE.Vector2(q[0], q[1]))), all = R.flat(), out = []; for (const f of THREE.ShapeUtils.triangulateShape(v[0], v.slice(1))) { let [a, b, c] = f.map(i => [all[i][0], all[i][1], all[i][2] + dz]); if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0) [b, c] = [c, b]; out.push([a, b, c]); } return out; };
  // things that only exist near the viewer: item = [x, y, z, turn, sx, sy, sz, colour, pitch]
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  // drawn between R0 and R meters away, color times k
  const near = (g, mat, items, R, cap, cast = true, R0 = 0, k = 1) => { const m = new THREE.InstancedMesh(g, mat, Math.min(cap, items.length) || 1); m.count = 0; m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; m.setColorAt(0, c.set(0xffffff)); grp.add(m); sets.push({ m, items, R, R0, k }); };
  function refill(x, y) {
    px = x; py = y;
    for (const o of sets) { const m = o.m, cap = m.instanceMatrix.count, R2 = o.R * o.R, L = []; for (const i of o.items) { const d = (i[0] - x) ** 2 + (i[1] - y) ** 2; if (d < R2 && d >= o.R0 * o.R0) L.push([d, i]); } if (L.length > cap) { L.sort((a, b) => a[0] - b[0]); L.length = cap; }
      L.forEach(([, i], n) => { e.set(0, i[3], i[8] || 0); m.setMatrixAt(n, M.compose(v.set(i[0], i[2], -i[1]), q.setFromEuler(e), s.set(i[4], i[5], i[6]))); c.set(i[7]); if (o.k !== 1) { c.multiplyScalar(o.k); c.lerp(W1, .35); } m.setColorAt(n, c); }); m.count = L.length; m.visible = L.length > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
  }

  function build() {
    grp = new THREE.Group(); scene.add(grp);
    const STEEL = 0x434944, EDGE = 0x8f8a80;
    // ---- deck: gravel, fascia girders, soffit ----
    deck = new Uint16Array(RW * RH); const base = soup(), steel = soup(), stiff = [], rail = [];
    for (const p of D.deck) for (const [a, b, d] of fill(rings(p), 0)) {
        base.tri(a, b, d, 0x857d70); const k = -1.15; steel.tri([a[0], a[1], a[2] + k], [d[0], d[1], d[2] + k], [b[0], b[1], b[2] + k], 0x35393a);
        const x0 = Math.floor(Math.min(a[0], b[0], d[0])), x1 = Math.max(a[0], b[0], d[0]), y0 = Math.floor(Math.min(a[1], b[1], d[1])), y1 = Math.max(a[1], b[1], d[1]), A = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]); if (A < 1e-6) continue;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const X = x + .5, Y = y + .5, u = ((X - a[0]) * (d[1] - a[1]) - (Y - a[1]) * (d[0] - a[0])) / A, w = ((b[0] - a[0]) * (Y - a[1]) - (b[1] - a[1]) * (X - a[0])) / A; if (u > -.02 && w > -.02 && u + w < 1.02) { const i = (y - RY) * RW + x - RX; if (i >= 0 && i < deck.length) deck[i] = (a[2] + (b[2] - a[2]) * u + (d[2] - a[2]) * w) * 100; } }
      }
    for (const p of D.edge) for (const r of rings(p)) for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) continue; const at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], h = Math.atan2(b[1] - a[1], b[0] - a[0]);
        steel.beam(a, b, .1, -1.15, .02, STEEL); steel.beam(a, b, .42, -1.25, -1.13, STEEL); steel.beam(a, b, .42, .02, .22, EDGE);
        for (let n = Math.max(1, Math.round(L / 1.55)), j = 0; j < n; j++) { const m = at((j + .5) / n); if (L > .8) stiff.push([m[0], m[1], m[2] - 1.15, h, 1, 1, 1, STEEL]); const w = L / n; rail.push([m[0], m[1], m[2] + .22, h, w, 1, 1, 0xffffff]); }
    }
    base.mesh(vcMat); 
    for (const k of D.cols) {
      const [x0, y0, x1, y1, z] = [k[0] / 20, k[1] / 20, k[2] / 20, k[3] / 20, k[6] / 20], a = [x0, y0, z], b = [x1, y1, z], h = Math.atan2(y1 - y0, x1 - x0); steel.beam(a, b, .34, -2.0, -1.2, STEEL, 1);
      [[x0, y0, k[4]], [x1, y1, k[5]]].forEach(([x, y, ok]) => { if (!ok) return; const g = height(x, y); if (z - g < 3.2) return; const u = [Math.cos(h) * .23, Math.sin(h) * .23], P = (zz, r) => [[x - u[0] * r, y - u[1] * r, zz], [x + u[0] * r, y + u[1] * r, zz]]; const [p, w] = P(g, 1), [p2, w2] = P(g, 1.5), H = z - g - 1.25; steel.beam(p, w, .46, -.3, H, STEEL, 1); steel.beam(p2, w2, .8, -.3, .3, STEEL, 1); steel.beam(P(z, 1.6)[0], P(z, 1.6)[1], .5, -2.25, -2.0, STEEL, 1); });
    }
    steel.mesh(vcMat);
    // ---- walkway and planting ----
    const walk = soup(), bed = soup(), curb = soup(); for (const p of D.walk) for (const t of fill(rings(p), .1)) walk.tri(...t, 0xb3aca0);
    const tufts = [], shrubs = [], trees = [], GR = [0xb39a5a, 0x9f8a4e, 0x7d8a48, 0x64783a, 0x8c7c4a, 0xc2ab6c], FL = [0x7a5a9a, 0xd8d0c0, 0xb4506a, 0xc9a13a, 0x9a78b4], TR = [[.95, 1, .8], [1.05, 1, .72], [.8, .95, .72]];
    // how far a point is from the nearest path, so that trees never hang over people's heads
    const off = (x, y) => { let m = 99; for (const p of api.paths) { const dx = p[3] - p[0], dy = p[4] - p[1], u = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy))); m = Math.min(m, Math.hypot(p[0] + dx * u - x, p[1] + dy * u - y)); } return m; };
    const pick = a => a[rnd() * a.length | 0], dens = touch ? 1.6 : 3.4;
    for (const p of D.bed) for (const [a, b, d] of fill(rings(p), .14)) {
        bed.tri(a, b, d, 0xffffff); const A = ((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])) / 2, put = (n, f) => { n = Math.floor(n + rnd()); while (n-- > 0) { let u = rnd(), w = rnd(); if (u + w > 1) { u = 1 - u; w = 1 - w; } f(a[0] + (b[0] - a[0]) * u + (d[0] - a[0]) * w, a[1] + (b[1] - a[1]) * u + (d[1] - a[1]) * w, a[2] + (b[2] - a[2]) * u + (d[2] - a[2]) * w); } };
        put(A * dens, (x, y, z) => { const k = Math.sin(x * .13) + Math.sin(y * .17 + 1.3), f = rnd() < .13, h = (f ? .55 : .5 + .3 * k * .5) * (.7 + rnd() * .7); tufts.push([x, y, z - .02, rnd() * 6.28, .8 + rnd() * .5, Math.max(.28, h), .8 + rnd() * .5, f ? FL[Math.abs(Math.floor(x * .09) + Math.floor(y * .07)) % 5] : k > .4 ? pick(GR.slice(0, 3)) : pick(GR)]); });
        put(A * .10, (x, y, z) => { const o = off(x, y); if (o < 2.3) return; const h = Math.min(1.5, .3 + (o - 1.9) * .35) * (.7 + rnd() * .6); shrubs.push([x, y, z - .08, rnd() * 6.28, h * (1 + rnd() * .5), h, h * (1 + rnd() * .5), pick([0x93a56a, 0xb0a860, 0x7f9a62, 0xc08a58, 0xa8b078])]); });
        put(A * .05, (x, y, z) => { const o = off(x, y); if (o < 3.1) return; const h = 3.6 + rnd() * 3, w = Math.min(h * .95, (o - 1.2) * 1.5); trees.push([x, y, z - .1, rnd() * 6.28, w, h, w, new THREE.Color(...pick(TR)).getHex()]); });
      }
    for (const p of D.curb) for (const r of rings(p)) for (let i = 0; i < r.length; i++) curb.beam(r[i], r[(i + 1) % r.length], .06, 0, .2, 0x5a4334);
    walk.mesh(walkMat, false); bed.mesh(bedMat, false); curb.mesh(vcMat, false);
    const old = soup(); for (const r of D.rails) for (let i = 0; i + 5 < r.length; i += 3) { const a = [r[i] / 20, r[i + 1] / 20, r[i + 2] / 20], b = [r[i + 3] / 20, r[i + 4] / 20, r[i + 5] / 20]; old.beam(a, b, .13, .12, .16, 0x4a3529); old.beam(a, b, .07, .16, .3, 0x7a5a44); } old.mesh(vcMat, false);
    const LF = leaves(), NR = touch ? 45 : 110; // leafy up close, simple shapes beyond
    // blades fan out from the root; each is one long triangle
    const bl = new THREE.BufferGeometry(), P = [], N = []; for (let i = 0; i < 18; i++) { const a = i * 2.4, r = .1 + .32 * ((i * .618) % 1), H = .6 + .4 * ((i * .37) % 1), x = Math.cos(a), z = Math.sin(a), w = .016; P.push(x * .05 - z * w, 0, z * .05 + x * w, x * .05 + z * w, 0, z * .05 - x * w, x * r, H, z * r); for (let k = 0; k < 3; k++) N.push(x * .35, .93, z * .35); }
    bl.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); bl.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    near(merge([[bl, 0xffffff]]), grassMat, tufts, touch ? 45 : 75, touch ? 1500 : 5200, false);
    near(merge([[blob(.5, 1, 0, .42, 0, .8), 0xffffff * 1 && 0x9cae78]]), leafMat, shrubs, touch ? 200 : 420, touch ? 400 : 1300, true, NR);
    near(LF.tree(5, false, touch ? 26 : 44, true), LF.mat, shrubs, NR, touch ? 300 : 900, true, 0, 2.6);
    near(merge([[cyl(.008, .016, .6, 0, 0, 0, 5), 0xb9b0a4], [cyl(.005, .009, .5, .05, .15, .03, 4), 0xb9b0a4], [blob(.2, 1, 0, .78, 0, 1.05), 0x93ad66], [blob(.16, 1, .13, .56, .07, .9), 0x86a05c], [blob(.15, 1, -.11, .6, -.09, .9), 0x8ca662]]), leafMat, trees, 1300, touch ? 260 : 600, true, NR);
    near(LF.tree(41, false, touch ? 50 : 84), LF.mat, trees, NR, touch ? 60 : 160, true, 0, 1.02);
    // ---- railings, benches that rise out of the planks ----
    const RL = 0x4b4f4e; near(merge([[box(1, .06, .07, 0, 1.0, 0), 0x6d6257], ...[.18, .38, .58, .78].map(y => [box(1, .016, .016, 0, y, 0), RL]), [box(.035, 1.0, .06, -.5, 0, 0), RL]]), vcMat, rail, touch ? 160 : 380, touch ? 500 : 1700, false);
    near(merge([[box(.1, 1.15, .16), 0xffffff]]), vcMat, stiff, touch ? 160 : 420, touch ? 500 : 1700, false);
    const wood = []; for (let i = 0; i < 5; i++) wood.push([box(2.5, .05, .085, .2, .43, -.2 + i * .1), 0x8a6242]); wood.push([new THREE.BoxGeometry(1.35, .09, .46).rotateZ(.31).translate(-1.55, .21, 0), 0xb3aca0], [box(.5, .09, .46, -.75, .36, 0), 0xb3aca0], [box(.12, .4, .4, 1.1, 0, 0), 0x55585a], [box(.12, .36, .4, -.4, 0, 0), 0x55585a]);
    near(merge(wood), vcMat, D.bench.map(b => [b[0] / 20, b[1] / 20, b[2] / 20 + .1, b[3] / 1000 - Math.PI / 2, 1, 1, 1, 0xffffff]), 320, 90);
    trains();
  }

  // ---- the yard: ballast, ties, rails, and the trains laid up between rush hours ----
  function trains() {
    const bal = soup(), st = soup(), mid = [], cab = []; let n = 0;
    for (const t of D.tracks) {
      const Q = [], S = [0]; for (let i = 0; i < t.length; i += 2) Q.push([t[i] / 20, t[i + 1] / 20]); for (let i = 1; i < Q.length; i++) S.push(S[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]));
      const L = S[S.length - 1], raw = d => { let i = 1; while (i < S.length - 1 && S[i] < d) i++; const u = (d - S[i - 1]) / (S[i] - S[i - 1]), x = Q[i - 1][0] + (Q[i][0] - Q[i - 1][0]) * u, y = Q[i - 1][1] + (Q[i][1] - Q[i - 1][1]) * u; return [x, y]; };
      // the bed of the track is graded: average the ground so that rails and cars run smooth
      const Z = [], dz = 6, nz = Math.ceil(L / dz); for (let i = 0; i <= nz; i++) { const p = raw(Math.min(L, i * dz)); Z.push(height(p[0], p[1])); } for (let k = 0; k < 3; k++) for (let i = 1; i < nz; i++) Z[i] = Math.max(Z[i], (Z[i - 1] + Z[i] + Z[i + 1]) / 3);
      const at = d => { const p = raw(d), u = Math.min(nz - 1e-6, Math.max(0, d / dz)), i = Math.floor(u); return [p[0], p[1], Z[i] + (Z[i + 1] - Z[i]) * (u - i) + .22]; };
      let a = at(0); for (let i = 1; i <= nz; i++) {
        const d = Math.min(L, i * dz), b = at(d), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, o = (p, w, h = 0) => [p[0] - dy / l * w, p[1] + dx / l * w, p[2] + h], d0 = (i - 1) * dz;
        bal.quad(o(a, 1.9), o(a, -1.9), o(b, -1.9), o(b, 1.9), 0xffffff); bal.uv(d0, 1.9, d0, -1.9, d, -1.9, d0, 1.9, d, -1.9, d, 1.9);
        for (const s of [1, -1]) { bal.quad(o(a, s * 1.9), o(a, s * 2.5, -.5), o(b, s * 2.5, -.5), o(b, s * 1.9), 0xffffff); bal.uv(d0, 1.9, d0, 2.5, d, 2.5, d0, 1.9, d, 2.5, d, 1.9); st.beam(o(a, s * .7175), o(b, s * .7175), .07, .02, .17, 0x8d8a86); }
        st.beam(o(a, 1.52), o(b, 1.52), .16, .1, .27, 0x9a8f7c); a = b;
      }
      // about four tracks in five are full in the middle of the day
      n++; if (n % 5 === 3) continue; const CL = 25.9, k = Math.min(8, Math.floor((L - 8) / CL)) - (n % 7 === 4 ? 2 : 0), s0 = Math.max(3, L - 5 - k * CL);
      for (let i = 0; i < k; i++) { const d = s0 + (i + .5) * CL, f = at(d + 9), g = at(d - 9), m = at(d), h = Math.atan2(f[1] - g[1], f[0] - g[0]), p = Math.atan2(f[2] - g[2], 18), end = i === 0 ? Math.PI : i === k - 1 ? 0 : null, it = [m[0], m[1], (f[2] + g[2]) / 2 + .17, h + (end || 0), 1, 1, 1, 0xffffff, end ? -p : p]; (end === null ? mid : cab).push(it); }
    }
    const b = bal.mesh(trackMat, false); b.material.side = THREE.DoubleSide; st.mesh(vcMat, false);
    // a Long Island Rail Road multiple-unit car: 25.6 m of stainless steel
    const SS = 0xb4b9bd, S2 = 0x9ba1a6, BL = 0x12161a, DK = 0x25282b, F = .012, W = 1.6, prof = [[-W, .95], [W, .95], [W, 3.15], [W - .12, 3.55], [W - .5, 3.86], [0, 3.98], [-W + .5, 3.86], [-W + .12, 3.55], [-W, 3.15]];
    const sh = new THREE.Shape(prof.map(p => new THREE.Vector2(...p))), body = x0 => new THREE.ExtrudeGeometry(sh, { depth: 25.5, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x0, 0, 0);
    const car = front => {
      const L = [[body(-12.75), SS, F]]; for (const s of [-1, 1]) {
        L.push([box(25.3, .86, .03, 0, 2.02, s * W), BL, F], [box(25.5, .11, .035, 0, 1.78, s * W), 0x1f4f9e, F], [box(25.5, .05, .035, 0, 1.70, s * W), 0xd8a62a, F]); for (const y of [1.08, 1.22, 1.36, 1.5]) L.push([box(25.5, .035, .02, 0, y, s * W), S2, F]);
        for (const x of [-6.2, 6.2]) L.push([box(1.42, 2.02, .05, x, 1.05, s * W), 0xa5abb0, F], [box(.5, .86, .02, x - .34, 2.04, s * (W + .03)), BL, F], [box(.5, .86, .02, x + .34, 2.04, s * (W + .03)), BL, F], [box(.025, 2.0, .02, x, 1.06, s * (W + .03)), DK, F]);
        for (const x of [-10.6, -8.6, -3.6, -1.2, 1.2, 3.6, 8.6, 10.6]) L.push([box(1.7, .62, .012, x, 2.14, s * (W + .02)), 0x3a4852, F]);
      }
      for (const x of [-7.4, 7.4]) L.push([box(4.2, .22, 1.9, x, 3.9, 0), 0x7d8387, F], [box(1.2, .06, 1.2, x, 4.12, 0), DK, F]); L.push([box(3, .14, 1.4, 0, 3.92, 0), 0x868c90, F]);
      for (const x of [-9, 9]) { L.push([box(3.4, .42, 2.3, x, .34, 0), DK, F]); for (const w of [-1.25, 1.25]) for (const s of [-1, 1]) L.push([new THREE.CylinderGeometry(.44, .44, .13, 12).rotateX(Math.PI / 2).translate(x + w, .44, s * .75), 0x57534f, F]); }
      L.push([box(9, .55, 2.5, 0, .42, 0), 0x3a3d40, F], [box(.5, 2.5, 1.2, -12.85, 1.05, 0), DK, F]);
      if (front) L.push([box(.1, 1.62, 2.9, 12.76, 1.98, 0), BL, F], [box(.12, .72, 3.0, 12.76, 1.1, 0), 0xd9a32a, F], [box(.13, .16, 3.0, 12.76, 1.5, 0), 0x1f4f9e, F], [box(.04, .82, .92, 12.83, 2.3, .85), 0x2f3f4b, F], [box(.04, .82, .92, 12.83, 2.3, -.85), 0x2f3f4b, F], [box(.04, 1.9, .72, 12.83, 1.2, 0), 0x2a2d30, F], ...[-1, 1].flatMap(s => [[box(.05, .15, .3, 12.84, 1.24, s * 1.1), 0xfff3d8, .55], [box(.05, .1, .14, 12.84, 3.34, s * 1.2), 0xc2281c, .7]]), [box(.7, .3, .4, 12.95, .55, 0), DK, F]);
      else L.push([box(.5, 2.5, 1.2, 12.85, 1.05, 0), DK, F]);
      return merge(L);
    };
    near(car(false), vcMat, mid, 2600, 240); near(car(true), vcMat, cab, 2600, 70); yard = { cars: mid.length + cab.length };
    // light masts over the ladder tracks
    const mast = merge([[cyl(.12, .2, 19, 0, 0, 0, 8), 0x6f7376], [box(2.6, .18, .5, 0, 19, 0), 0x55595c], ...[-1, 0, 1].map(k => [box(.6, .12, .55, k * .85, 18.86, 0), 0xfff0d0, .5])]);
    near(mast, vcMat, [[-2160, -1757], [-2115, -1731], [-2070, -1700], [-2108, -1790], [-2050, -1756], [-2150, -1668], [-2090, -1650]].map(([x, y]) => [x, y, height(x, y), .5, 1, 1, 1, 0xffffff]), 2600, 8);
  }

  const load = () => asked || (asked = fetch('data/west.json').then(r => r.json()).then(j => { D = j; api.paths = j.paths.map(p => p.map(k => k / 20)); }).catch(e => console.warn('The High Line did not load: ' + e.message)));
  const api = {
    paths: [], load, get ready() { return !!grp; }, get yard() { return yard; },
    // height of the High Line's walking surface at a point, or 0 away from it
    deckAt(x, y) { if (!deck) return 0; const i = Math.floor(x) - RX, j = Math.floor(y) - RY; return i < 0 || j < 0 || i >= RW || j >= RH ? 0 : deck[j * RW + i] / 100; },
    // true when it has just been built, so that shadows are redrawn
    step(x, y, ok) { const d = Math.hypot(x + 2150, y + 2400); if (d > 3600 && !asked) return false; load(); if (!D) return false; let fresh = false; if (!grp) { if (!ok) return false; build(); fresh = true; } grp.visible = d < 6500; if (grp.visible && (x - px) ** 2 + (y - py) ** 2 > 64) refill(x, y); return fresh; }
  };
  return api;
}
