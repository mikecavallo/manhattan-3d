// Street life that stays put: leafy trees, parked cars, sidewalk sheds.
// Parking spots follow the city's parking signs; sheds follow active permits (tools/curbside.py).
import * as THREE from './lib/three.module.js';
import { U, NOISE } from './materials.js';

const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

/* ---------- trees made of leaf sprays ---------- */
function spray() { // left half: leaves, right half: the same twigs bare
  const S = 512, c = document.createElement('canvas'); c.width = S * 2; c.height = S; const x = c.getContext('2d', { willReadFrequently: true }), r = rng(77);
  const L = [], twig = (o, X, Y, a, l, w, d) => { const X2 = X + Math.cos(a) * l, Y2 = Y + Math.sin(a) * l; x.strokeStyle = o ? '#6b5a49' : '#4b4030'; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(X + o, Y); x.lineTo(X2 + o, Y2); x.stroke(); if (!o) for (let i = 0; i < 7; i++) L.push([X + (X2 - X) * r(), Y + (Y2 - Y) * r(), a + (r() - .5) * 2.6]); if (d) for (let i = 0; i < 3; i++) twig(o, X + (X2 - X) * (.35 + i * .3), Y + (Y2 - Y) * (.35 + i * .3), a + (i % 2 ? 1 : -1) * (.45 + r() * .5), l * .62, w * .62, d - 1); };
  for (const o of [0, S]) for (let k = 0; k < 6; k++) twig(o, S / 2, S / 2, k * 1.047 + r() * .4, 105 + r() * 40, o ? 5 : 4, 2);
  L.sort(() => r() - .5); L.forEach(([X, Y, a], i) => { if (Math.hypot(X - S / 2, Y - S / 2) > S * .47) return; const t = i / L.length, l = 26 + r() * 15; x.save(); x.translate(X, Y); x.rotate(a); x.fillStyle = `hsl(${74 + r() * 24},${24 + r() * 16}%,${19 + t * 22 + r() * 8}%)`; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(l * .45, -l * .42, l, 0); x.quadraticCurveTo(l * .45, l * .42, 0, 0); x.fill(); x.strokeStyle = 'rgba(210,225,150,.25)'; x.lineWidth = 1; x.beginPath(); x.moveTo(2, 0); x.lineTo(l * .9, 0); x.stroke(); x.restore(); });
  x.fillStyle = '#fff'; x.fillRect(0, 0, 10, 10); x.fillRect(S, 0, 10, 10);
  const im = x.getImageData(0, 0, S * 2, S), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 12) { const b = (i / 4 % (S * 2)) >= S; d[i] = b ? 104 : 80; d[i + 1] = b ? 90 : 94; d[i + 2] = b ? 74 : 50; }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), S * 2, S, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function leafTree(seed, tall, cards, bush) { // bush: the same sprays in a low dome, no trunk
  const P = [], N = [], C = [], T = [], I = [], r = rng(seed); let n = 0;
  const limb = (a, b, ra, rb, k) => { // tapered tube between two points
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A).normalize(), u = new THREE.Vector3(1, 0, .3).cross(d).normalize(), v = d.clone().cross(u);
    for (const [p, R] of [[A, ra], [B, rb]]) for (let i = 0; i <= k; i++) { const t = i / k * 6.2832, x = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t)); P.push(p.x + x.x * R, p.y + x.y * R, p.z + x.z * R); N.push(x.x, x.y, x.z); C.push(.105, .088, .070); T.push(.004, .004); }
    for (let i = 0; i < k; i++) I.push(n + i, n + i + 1, n + k + 1 + i, n + i + 1, n + k + 2 + i, n + k + 1 + i); n += 2 * (k + 1);
  };
  if (!bush) limb([0, -.02, 0], [.001, .05, 0], .027, .0168, 9), limb([.001, .05, 0], [.006, .30, .004], .0168, .0115, 9), limb([.006, .30, .004], [-.004, .62, 0], .0115, .005, 6);
  const K = [], m = tall ? 11 : 13; if (bush) for (let i = 0; i < m; i++) { const a = i * 2.399, e = i / (m - 1), R = .36 * Math.sqrt(1 - e * e * .9); K.push([Math.cos(a) * R, .16 + e * .56, Math.sin(a) * R]); } else for (let i = 0; i < m; i++) { const a = i * 2.399 + r() * .5, e = i / (m - 1), R = (tall ? .19 : .235) * Math.sqrt(Math.max(.05, 1 - Math.pow(2 * e - .92, 2))), p = [Math.cos(a) * R, (tall ? .38 : .44) + e * (tall ? .54 : .44), Math.sin(a) * R]; K.push(p); if (i < 9) { const s = .26 + e * .3; limb([0, s, 0], [p[0] * .8, p[1] - .03, p[2] * .8], .0075, .0022, 4); } }
  const q = new THREE.Quaternion(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), c = new THREE.Vector3(0, bush ? .1 : .52, 0), o = new THREE.Vector3();
  for (let i = 0; i < cards; i++) {
    const k = K[i % m], a = r() * 6.283, b = Math.acos(2 * r() - 1), R = (bush ? .15 : .085) * Math.cbrt(r() + .1); o.set(k[0] + R * Math.sin(b) * Math.cos(a), k[1] + R * Math.cos(b) * .9, k[2] + R * Math.sin(b) * Math.sin(a));
    Z.copy(o).sub(c).normalize().add(X.set(r() - .5, r() - .2, r() - .5).multiplyScalar(1.5)).normalize(); q.setFromUnitVectors(Y.set(0, 0, 1), Z); const sp = r() * 6.283, h = (.105 + r() * .045) * (bush ? 1.9 : 1);
    X.set(Math.cos(sp), Math.sin(sp), 0).applyQuaternion(q); Y.set(-Math.sin(sp), Math.cos(sp), 0).applyQuaternion(q); const f = r() < .5 ? 0 : 1;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const x = o.x + (X.x * sx + Y.x * sy) * h, y = o.y + (X.y * sx + Y.y * sy) * h, z = o.z + (X.z * sx + Y.z * sy) * h; P.push(x, y, z);
      const l = new THREE.Vector3(x, y - (bush ? .1 : .58), z).normalize().addScaledVector(Z, .35).normalize(); N.push(l.x, l.y, l.z);
      const ao = bush ? Math.min(1, .30 + y * .8 + Math.hypot(x, z) * .4) : Math.min(1, .42 + Math.hypot(x, z) * 1.25 + Math.max(0, y - .55) * .75); C.push(ao, ao, ao); T.push(((sx + 1) / 2 === f ? .988 : .012) * .5, (sy + 1) / 2 * .976 + .012);
    }
    I.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g;
}
function leafMaterial(map) {
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .8, side: THREE.DoubleSide, alphaTest: .42, alphaToCoverage: true, envMapIntensity: .8 });
  m.onBeforeCompile = s => {
    s.uniforms.time = U.time; s.uniforms.night = U.night; s.uniforms.season = U.season; s.uniforms.snow = U.snow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float time,season;varying float vLeaf,vBare;varying vec3 vTw,vIo;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vLeaf=step(.005,uv.x);vec3 io=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;transformed+=vLeaf*.006*vec3(sin(time*1.7+io.x+position.y*21.),.6*sin(time*2.3+position.x*37.),cos(time*1.4+io.z+position.x*23.));vTw=io+position*9.;vIo=io;`)
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvBare=0.;if(uv.x>.005&&season>2.5\n#ifdef USE_INSTANCING_COLOR\n&&instanceColor.g<instanceColor.r*1.2\n#endif\n){vMapUv.x+=.5;vBare=1.;}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vLeaf,vBare;varying vec3 vTw,vIo;uniform float night,season,snow;${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {vec2 ts=vec2(1024.,512.)*vMapUv;vec2 a=dFdx(ts),b=dFdy(ts);float lod=max(0.,.5*log2(max(dot(a,a),dot(b,b))));if(vLeaf>.5){diffuseColor.a*=1.+lod*.28;
          if(vBare<.5){float tn=vn(vTw.xz*.37+vTw.y);diffuseColor.rgb*=mix(vec3(.82,.92,.8),vec3(1.22,1.10,.92),tn)*1.28;
            if(season>1.5&&season<2.5){float h=h21(floor(vTw.xz*.013+vTw.zx*.007));vec3 k=h<.35?vec3(1.9,.62,.18):h<.7?vec3(2.2,1.25,.22):vec3(1.5,.40,.20);float l=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(diffuseColor.rgb,l*k*1.35,.55+.45*vn(vTw.xz*.7+3.));}}
          else diffuseColor.rgb*=1.15;if(snow>0.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.81,.86),snow*(vBare>.5?.42:.7)*smoothstep(.35,.7,vn(vTw.xz*3.+vTw.y*5.)));}
        else{float cl=1.-smoothstep(.02,.09,max(length(dFdx(vTw)),length(dFdy(vTw)))),kd=h21(floor(vIo.xz*.7)); // bark: furrows, and on two trees in five the peeling patches of a London plane
          float rg=vn(vec2(vTw.x*34.+vTw.z*27.,vTw.y*2.6+vTw.z*3.)),fl=vn(vec2(vTw.x*9.+vTw.z*7.,vTw.y*4.2)+kd*9.);
          vec3 bk=mix(vec3(.62,.60,.60),vec3(1.75,1.62,1.45),smoothstep(.28,.72,rg));if(kd<.42)bk=mix(bk*vec3(1.25,1.3,1.2),vec3(4.1,4.4,4.0)*(.85+.3*rg),smoothstep(.50,.58,fl));diffuseColor.rgb*=mix(vec3(1.25),bk,cl);}}`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif(vLeaf>.5){normal=normalize(vNormal);nonPerturbedNormal=normal;}')
      .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n#if NUM_DIR_LIGHTS>0\nif(vLeaf>.5)reflectedLight.directDiffuse+=directLight.color*BRDF_Lambert(diffuseColor.rgb*vec3(1.15,1.12,.7))*(max(dot(-normal,directLight.direction),0.)*.55+.10);\n#endif')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.46)*night*.16;');
  };
  m.customProgramCacheKey = () => 'leaf'; return m;
}

// one leaf texture and material for every leafy thing in the city
let leafy = null; export const leaves = () => leafy ||= { mat: leafMaterial(spray()), tree: leafTree };
export function makeStreet({ scene, pool, merge, box, cyl, mat, touch, height, isSolid, forTiles, treeM, treeC, fleet, SR, streetAt }) {
  const lm = leaves().mat, NT = touch ? 260 : 1300;
  const trees = [pool(leafTree(11, false, touch ? 60 : 110), lm, NT), pool(leafTree(29, true, touch ? 54 : 96), lm, NT)]; for (const t of trees) t.setColorAt(0, new THREE.Color(1, 1, 1));
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();

  // the square of earth a street tree stands in, with its steel edge
  const PW = 1.5, pit = pool(merge([[box(PW, .05, PW, 0, -.02), 0x5d4a38], [box(PW + .1, .09, .05, 0, -.02, PW / 2), 0x6b6c6b], [box(PW + .1, .09, .05, 0, -.02, -PW / 2), 0x6b6c6b], [box(.05, .09, PW, PW / 2, -.02), 0x6b6c6b], [box(.05, .09, PW, -PW / 2, -.02), 0x6b6c6b]]), mat, touch ? 80 : 260);

  // sidewalk shed, one bay: pipe posts, braces, plank deck, painted parapet, work lights
  const W = 2.44, F = .012, G = 0x8f9396, bay = [];
  for (const z of [.35, 2.45]) bay.push([cyl(.032, .032, 2.75, -W / 2, 0, z, 6), G, F], [box(.2, .03, .2, -W / 2, 0, z), 0x6d5438, F]);
  bay.push([new THREE.BoxGeometry(.03, .03, 2.75).rotateX(.86).translate(-W / 2, 1.7, 1.4), G, F], [new THREE.BoxGeometry(2.62, .03, .03).rotateZ(.36).translate(0, 2.22, 2.45), G, F]);
  bay.push([box(W, .16, .09, 0, 2.62, 2.45), 0x7b7f82, F], [box(W, .16, .09, 0, 2.62, .35), 0x7b7f82, F]); for (let i = 0; i < 4; i++) bay.push([box(.09, .13, 2.75, -W / 2 + W * (i + .5) / 4, 2.76, 1.4), 0x8a6a42, F]);
  bay.push([box(W, .05, 2.8, 0, 2.89, 1.4), 0x9a7a50, F], [box(W, 1.07, .045, 0, 2.94, 2.78), 0xffffff], [box(W, .07, .06, 0, 3.98, 2.78), 0xffffff], [box(.5, .05, .09, 0, 2.66, 1.4), 0xffeecb, 1]);
  const shed = pool(merge(bay), mat, touch ? 120 : 420), PAINT = [0x1d4a33, 0x1d4a33, 0x1d4a33, 0x24563c, 0x1f3f63, 0x8d9396, 0xb7b2a6]; shed.setColorAt(0, c.set(0xffffff));
  let sheds = null, asked = 0; const blocks = new Map(); let near = [];
  const O = { sheds: () => sheds, trees, shed, refresh, near: () => near, load: () => { if (asked) return; asked = 1; fetch('data/sheds.json').then(r => r.ok ? r.json() : null).then(j => { sheds = j || {}; O.stale = true; }).catch(() => { sheds = {}; }); } };
  const block = (i, j) => { const k = Math.floor(i / 3) + '_' + Math.floor(j / 3); if (!blocks.has(k)) { blocks.set(k, null); fetch('data/st/' + k + '.json').then(r => r.ok ? r.json() : {}).catch(() => ({})).then(d => { blocks.set(k, d); O.stale = true; }); } return blocks.get(k); };
  const hash = (a, b) => { const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h); }, PC = [0xe4e5e6, 0xdfe0e1, 0xb4b8bc, 0x8b9095, 0x55595e, 0x2c2f33, 0x141518, 0x17181b, 0x1b2b48, 0x5e1218, 0x38465a, 0x3a3f36, 0x6f6a5c];
  function refresh(px, py, low) {
    const nT = [0, 0]; if (low) O.load();
    // trees near enough to need leaves
    const R = low ? (touch ? 170 : 270) : 0, T = []; let rad = R;
    if (low) forTiles(px, py, R, t => { const a = t.trees; if (!a) return; for (let i = 0; i < a.length; i += 4) { const x = t.x0 + a[i] / 10, y = t.y0 + a[i + 1] / 10, d = (x - px) ** 2 + (y - py) ** 2; if (d < R * R) T.push([d, x, y, a[i + 2] / 10, a[i + 3]]); } });
    T.sort((a, b) => a[0] - b[0]); for (const o of T) { const k = hash(Math.round(o[1]), Math.round(o[2])) < .42 ? 1 : 0; if (nT[k] >= NT) { rad = Math.sqrt(o[0]); break; } treeM(M, o[1], height(o[1], o[2]), -o[2], o[3], o[4]); trees[k].setMatrixAt(nT[k], M); trees[k].setColorAt(nT[k]++, treeC(c, o[1], o[2], o[4])); }
    let np = 0; for (const o of T) { if (np >= pit.instanceMatrix.count || o[0] > 130 * 130) break; if (o[4]) continue; const w = streetAt(o[1], o[2]); if (!w || w[1] < 4 || w[1] > 13) continue; q.setFromEuler(e.set(0, w[2], 0)); pit.setMatrixAt(np++, M.compose(v.set(o[1], height(o[1], o[2]), -o[2]), q, s.set(1, 1, 1))); }
    pit.count = np; pit.instanceMatrix.needsUpdate = true;
    trees.forEach((t, k) => { t.count = nT[k]; t.instanceMatrix.needsUpdate = t.instanceColor.needsUpdate = true; }); U.near.value.set(px, -py, low ? rad : 0, 0);
    // parked cars
    near = []; const far = [], RP = touch ? 110 : 260;
    if (low) forTiles(px, py, RP, t => { if (!t.core) return; const d = block(t.i, t.j), a = d && d[t.k]; if (!a) return; for (let i = 0; i < a.length; i += 4) { const x = t.x0 + a[i] / 10, y = t.y0 + a[i + 1] / 10, r = Math.hypot(x - px, y - py); if (r > RP) continue; const h = hash(a[i], a[i + 1]), h2 = hash(a[i + 1], a[i] + 7), ty = a[i + 3] ? (h2 < .75 ? 4 : 3) : h < .34 ? 0 : h < .82 ? 2 : h < .93 ? 1 : h < .97 ? 3 : 4; (r < 42 ? near : far).push({ t: ty, c: ty === 4 ? (h2 < .8 ? 0xe6e7e7 : 0x24406b) : PC[h2 * PC.length | 0], cab: 0, x, y, h: a[i + 2] * Math.PI / 180 + (h - .5) * .035, spin: h * 9, turn: (h2 - .5) * .5 * (h > .7 ? 1 : 0), brake: 0, off: 1, r }); } });
    far.sort((a, b) => a.r - b.r); fleet.park(far, height);
    // sheds
    let n = 0; if (low && sheds) forTiles(px, py, SR, t => {
      const f = t.fronts; if (!f) return; const P = t.shedP || (t.shedP = planSheds(t));
      for (const o of P) { if (n >= shed.instanceMatrix.count) return; if (Math.hypot(o[0] - px, o[1] - py) > SR) continue; e.set(0, o[2], 0); q.setFromEuler(e); M.compose(v.set(o[0], height(o[0] + o[4] * 1.4, o[1] + o[5] * 1.4), -o[1]), q, s.set(o[3], 1, 1)); shed.setMatrixAt(n, M); shed.setColorAt(n++, c.set(o[6])); }
    });
    shed.count = n; shed.instanceMatrix.needsUpdate = shed.instanceColor.needsUpdate = true;
  }
  function planSheds(t) {
    const F8 = t.fronts, out = []; for (let i = 0; i < F8.length; i += 8) {
      const b = t.b[F8[i]]; if (!b || !sheds[b[0]]) continue; const x = t.x0 + F8[i + 1], y = t.y0 + F8[i + 2], nx = F8[i + 3], ny = F8[i + 4], w = F8[i + 5]; if (w < 2.4) continue;
      const m = Math.max(1, Math.round(w / W)), a = Math.atan2(nx, -ny), col = PAINT[hash(b[0] % 9973, 3) * PAINT.length | 0];
      for (let j = 0; j < m; j++) { const o = ((j + .5) / m - .5) * w, X = x - ny * o, Y = y + nx * o; if (isSolid(X + nx * 1.5, Y + ny * 1.5) || isSolid(X + nx * 2.8, Y + ny * 2.8)) continue; out.push([X, Y, a, w / m / W, nx, ny, col]); }
    } return out;
  }
  return O;
}
