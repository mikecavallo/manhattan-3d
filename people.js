// A light crowd: walkers follow the storefronts, a denser group fills the Times Square plazas.
import * as THREE from './lib/three.module.js';
import { U, addGlow } from './materials.js';

// one figure, 1.74 m tall. aP: x = limb (0 body, 1-2 legs, 3-4 arms), y = colour (0 skin, 1 coat, 2 trousers, 3 hair, 4 shoes)
function figure() {
  const P = [], N = [], A = [], I = []; let n = 0;
  const add = (g, limb, tone) => { const p = g.attributes.position, q = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(q.getX(i), q.getY(i), q.getZ(i)); A.push(limb, tone); } for (const i of g.index.array) I.push(i + n); n += p.count; };
  const cap = (r, l, x, y, z, sx = 1, sz = 1) => { const g = new THREE.CapsuleGeometry(r, l, 3, 8); g.scale(sx, 1, sz); return g.translate(x, y, z); };
  for (const [s, k] of [[-1, 1], [1, 2]]) { add(cap(.075, .68, s * .095, .47, 0), k, 2); add(cap(.055, .13, s * .095, .055, .05, 1, 1).rotateX(0), k, 4); const f = new THREE.BoxGeometry(.1, .08, .27).translate(s * .095, .04, .05); add(f, k, 4); }
  add(cap(.165, .44, 0, 1.12, 0, 1.12, .74), 0, 1); add(cap(.15, .12, 0, .86, 0, 1.12, .8), 0, 1);
  for (const [s, k] of [[-1, 3], [1, 4]]) { add(cap(.052, .5, s * .235, 1.12, 0), k, 1); add(new THREE.SphereGeometry(.048, 6, 5).translate(s * .235, .8, .01), k, 0); }
  add(cap(.05, .06, 0, 1.45, 0), 0, 0); const h = new THREE.SphereGeometry(.105, 10, 8); h.scale(.9, 1.16, 1); add(h.translate(0, 1.6, .01), 0, 0);
  const c = new THREE.SphereGeometry(.118, 10, 6, 0, 6.2832, 0, 1.75); c.scale(.94, 1.1, 1.04); c.rotateX(-.35); add(c.translate(0, 1.62, -.012), 0, 3);
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('aP', new THREE.Float32BufferAttribute(A, 2)); o.setIndex(I); return o;
}
const COAT = [0x16181c, 0x16181c, 0x22262e, 0x2e3a52, 0x5b4a3a, 0x8a7a66, 0x6d1f26, 0x39443a, 0xc9c3b6, 0x7e868f, 0xa8452c, 0xd8a531, 0x3e5f86, 0xe3e0da], PANT = [0x1b2130, 0x232c40, 0x15161a, 0x3a3f49, 0x4e4638, 0x5a6b82], SKIN = [0xf0c9ab, 0xe0ac86, 0xc58c62, 0x9a6440, 0x6e4529, 0x4a2e1d], HAIR = [0x15110e, 0x15110e, 0x2c1e15, 0x553a22, 0xa07c4a, 0x8b8b8b, 0x9a2f2c, 0x1f3c66];

export function makeCrowd(scene, touch, height, solid) {
  const N = touch ? 130 : 420, g = figure(), at = n => new THREE.InstancedBufferAttribute(new Float32Array(N * n), n), iG = at(2), iTop = at(3), iPan = at(3), iSk = at(3), iHr = at(3); iG.setUsage(THREE.DynamicDrawUsage);
  for (const [k, a] of Object.entries({ iG, iTop, iPan, iSk, iHr })) g.setAttribute(k, a);
  const mat = new THREE.MeshStandardMaterial({ roughness: .85 }); mat.defines = { USE_COLOR: '' };
  addGlow(mat, 'crowd', s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aP,iG;attribute vec3 iTop,iPan,iSk,iHr;')
    .replace('attribute vec3 color;', '').replace('#include <color_vertex>', 'vColor=vec4(aP.y<.5?iSk:aP.y<1.5?iTop:aP.y<2.5?iPan:aP.y<3.5?iHr:vec3(.02),1.);')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      if(aP.x>.5){float leg=step(aP.x,2.5),sd=mod(aP.x,2.)<.5?1.:-1.;float a=sin(iG.x)*iG.y*sd*(leg>.5?.36:-.3),py=leg>.5?.88:1.38;float c=cos(a),s=sin(a);float y=transformed.y-py,z=transformed.z;transformed.y=py+y*c+(leg>.5?max(0.,-cos(iG.x)*sd)*.06*iG.y*smoothstep(.88,0.,position.y):0.);transformed.z=z-y*s;}`); });
  const mesh = new THREE.InstancedMesh(g, mat, N); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true; scene.add(mesh);
  const L = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), pick = a => a[Math.random() * a.length | 0];
  let plaza = [], wait = 0;
  const clear = (x, y, dx, dy, len) => { for (let k = 0; k <= len; k += 2) if (solid(x + dx * k, y + dy * k)) return k - 3; return len; };
  function spawn(px, py, stores, far) {
    let x, y, h, len, stand = 0;
    const P = plaza.length && Math.hypot(plaza[0][0] - px, plaza[0][1] - py) < 420 && Math.random() < .78 ? pick(plaza) : null;
    if (P) { x = P[0] + Math.random() * 2 - 1; y = P[1] + Math.random() * 2 - 1; stand = Math.random() < .42 ? 1 : 0; h = Math.random() < .7 ? (Math.random() < .5 ? .48 : .48 + Math.PI) + Math.random() * .5 - .25 : Math.random() * 6.283; if (stand) h = Math.random() * 6.283; len = 26; }
    else { if (!stores.length) return null; const t = stores[Math.min(stores.length - 1, (Math.random() ** 1.4) * Math.min(stores.length, 260) | 0)], a = t[1][4] / 1000, o = 1.3 + Math.random() * 2.2; x = t[2] + Math.cos(a) * o; y = t[3] + Math.sin(a) * o; h = -a + (Math.random() < .5 ? 0 : Math.PI); len = 34; }
    const d = Math.hypot(x - px, y - py); if (d > 150 || d < (far ? 34 : 2.5)) return null; const dx = Math.sin(h), dy = Math.cos(h);
    if (solid(x, y)) return null; if (!stand) { const a = clear(x, y, dx, dy, len), b = clear(x, y, -dx, -dy, 8); if (a < 7) return null; len = a + Math.max(0, b); if (b > 0) { x -= dx * b; y -= dy * b; } }
    const p = { x, y, dx, dy, len, u: stand ? 0 : Math.random() * len, w: Math.random() < .5 ? 1 : -1, v: stand ? 0 : .95 + Math.random() * .65, h, hh: h, ph: Math.random() * 6.28, k: .9 + Math.random() * .17, top: pick(COAT), pan: pick(PANT), sk: pick(SKIN), hr: pick(HAIR), b: .92 + Math.random() * .2 };
    if (!stand && p.w < 0) p.hh = h + Math.PI; return p;
  }
  function paint(i) { const p = L[i]; iTop.setXYZ(i, ...c.set(p.top).toArray()); iPan.setXYZ(i, ...c.set(p.pan).toArray()); iSk.setXYZ(i, ...c.set(p.sk).toArray()); iHr.setXYZ(i, ...c.set(p.hr).toArray()); iTop.needsUpdate = iPan.needsUpdate = iSk.needsUpdate = iHr.needsUpdate = true; }
  return {
    set plaza(p) { plaza = p; L.length = 0; },
    step(dt, px, py, on, stores, near, calm) {
      mesh.visible = on; if (!on) { L.length = 0; mesh.count = 0; return; }
      const crowded = plaza.length && Math.hypot(plaza[0][0] - px, plaza[0][1] - py) < 420, want = Math.min(N, crowded ? N : stores.length * 1.1 | 0);
      const first = L.length < want * .5; if (L.length < want) for (let k = 0; k < (first ? 60 : 6) && L.length < want; k++) { const p = spawn(px, py, stores, !first); if (p) { L.push(p); paint(L.length - 1); } }
      for (let i = L.length - 1; i >= 0; i--) {
        const p = L[i]; let x = p.x + p.dx * p.u, y = p.y + p.dy * p.u; if (Math.hypot(x - px, y - py) > 185) { L[i] = L[L.length - 1]; L.pop(); if (i < L.length) paint(i); continue; }
        if (p.v && !calm) { p.u += p.v * p.w * dt; p.ph += p.v * dt * 4.1; if (p.u > p.len) { p.u = p.len; p.w = -1; } else if (p.u < 0) { p.u = 0; p.w = 1; } const t = p.h + (p.w < 0 ? Math.PI : 0); p.hh += Math.atan2(Math.sin(t - p.hh), Math.cos(t - p.hh)) * Math.min(1, dt * 3); x = p.x + p.dx * p.u; y = p.y + p.dy * p.u; }
        // step aside for the viewer
        let ox = 0, oy = 0; const ex = x - px, ey = y - py, d = Math.hypot(ex, ey); if (near && d < 2.6) { const r = (2.6 - d) / (d || 1); ox = ex * r; oy = ey * r; if (solid(x + ox, y + oy)) ox = oy = 0; }
        x += ox; y += oy; const sc = near && Math.hypot(x - px, y - py) < 1.1 ? 0 : p.k; e.set(0, Math.PI - p.hh, 0); q.setFromEuler(e); M.compose(v.set(x, height(x, y) + (p.v ? Math.abs(Math.cos(p.ph)) * .025 : 0), -y), q, s.set(sc * p.b, sc, sc * p.b)); mesh.setMatrixAt(i, M); iG.setXY(i, p.ph, p.v ? Math.min(1, p.v / 1.2) : .06);
      }
      mesh.count = L.length; mesh.instanceMatrix.needsUpdate = iG.needsUpdate = true;
    }, L, mesh
  };
}
