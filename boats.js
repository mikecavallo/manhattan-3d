// Traffic on the rivers: the Staten Island Ferry, commuter ferries, a sightseeing boat, a tug with its barge and a few sails.
// Routes follow the real crossings; boats, hulls and timing are drawn.
import * as THREE from './lib/three.module.js';
import { U, NOISE, propMaterial } from './materials.js';
const LL = (lo, la) => [(lo + 73.979241) * 84330, (la - 40.770524) * 111045];
const R = {
  si: [[-74.0135, 40.6989], [-74.0215, 40.6977], [-74.0295, 40.6916], [-74.0357, 40.6855], [-74.0390, 40.6765], [-74.0448, 40.6674], [-74.0528, 40.6613], [-74.0620, 40.6510]],
  east: [[-74.0036, 40.7031], [-73.9985, 40.7046], [-73.9933, 40.7065], [-73.9831, 40.7076], [-73.9780, 40.7084], [-73.9728, 40.7117], [-73.9697, 40.7195], [-73.9674, 40.7253], [-73.9674, 40.7330], [-73.9674, 40.7389], [-73.9640, 40.7467], [-73.9634, 40.7506], [-73.9566, 40.7584], [-73.9492, 40.7662], [-73.9461, 40.7701], [-73.9421, 40.7750]],
  week: [[-74.0056, 40.7612], [-74.0096, 40.7642], [-74.0127, 40.7711]],
  hob: [[-74.0205, 40.7145], [-74.0225, 40.7200], [-74.0230, 40.7290], [-74.0235, 40.7350]],
  hud: [[-74.0300, 40.6900], [-74.0245, 40.7050], [-74.0215, 40.7220], [-74.0180, 40.7430], [-74.0085, 40.7650], [-73.9900, 40.7930], [-73.9700, 40.8220], [-73.9560, 40.8470], [-73.9440, 40.8680]],
  bay: [[-74.0330, 40.6960], [-74.0400, 40.6870], [-74.0370, 40.6790], [-74.0290, 40.6830], [-74.0270, 40.6930], [-74.0330, 40.6960]]
};
function build(f) { // colored boxes and hulls, merged
  const P = [], N = [], C = [], L = [], c = new THREE.Color();
  const quad = (a, b, d, e, col, l = 0) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [e[0] - a[0], e[1] - a[1], e[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], k = Math.hypot(...n) || 1; c.set(col); for (const p of [a, b, d, a, d, e]) { P.push(...p); N.push(n[0] / k, n[1] / k, n[2] / k); C.push(c.r, c.g, c.b); L.push(l); } };
  const box = (x, y, z, w, h, d, col, l = 0) => { const a = x - w / 2, b = x + w / 2, e = y + h, q = z - d / 2, r = z + d / 2; quad([a, y, r], [b, y, r], [b, e, r], [a, e, r], col, l); quad([b, y, q], [a, y, q], [a, e, q], [b, e, q], col, l); quad([b, y, r], [b, y, q], [b, e, q], [b, e, r], col, l); quad([a, y, q], [a, y, r], [a, e, r], [a, e, q], col, l); quad([a, e, r], [b, e, r], [b, e, q], [a, e, q], col, l); };
  // half widths from stern (-) to bow (+) along z; double-ended hulls taper both ways
  const hull = (len, wid, y0, y1, col, deck, both) => { const S = []; for (let i = 0; i <= 14; i++) { const t = i / 14, b = Math.min(1, (1 - t) * 3.2), s = both ? Math.min(1, t * 3.2) : 1; S.push([(t - .5) * len, wid / 2 * Math.min(Math.sqrt(Math.min(1, b * (2 - b))), Math.sqrt(Math.min(1, s * (2 - s))))]); } for (let i = 0; i < 14; i++) { const [z, a] = S[i], [w, b] = S[i + 1]; quad([a * .86, y0, z], [b * .86, y0, w], [b, y1, w], [a, y1, z], col); quad([-b * .86, y0, w], [-a * .86, y0, z], [-a, y1, z], [-b, y1, w], col); quad([a, y1, z], [b, y1, w], [-b, y1, w], [-a, y1, z], deck); } quad([-S[0][1], y0, S[0][0]], [S[0][1], y0, S[0][0]], [S[0][1], y1, S[0][0]], [-S[0][1], y1, S[0][0]], col); };
  const deck = (y, h, w, d, col, z = 0, gl = 0x20292e) => { box(0, y, z, w, h, d, col); box(0, y + h * .34, z, w + .12, h * .36, d * .94, gl, .55); };
  f({ quad, box, hull, deck }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('lamp', new THREE.Float32BufferAttribute(L, 1)); return g;
}
const OR = 0xe06a1c, KIND = {
  si: [94, 21, () => build(b => { b.hull(94, 21, -1, 4.2, OR, 0x6b6e70, true); b.deck(4.2, 4.6, 20, 84, OR); b.deck(8.8, 4.2, 19, 78, OR); b.deck(13, 3.6, 17, 62, OR); for (const s of [-1, 1]) { b.box(0, 16.6, s * 27, 9, 3, 5, 0xe9e6dc); b.box(0, 17.6, s * 27, 9.2, 1.2, 5.2, 0x1f282d, .6); } b.box(0, 16.6, 0, 5, 7, 8, 0x23282b); b.box(0, 16.6, 0, 14, .5, 50, 0xb9b6ad); })],
  cat: [26, 8.5, () => build(b => { b.hull(26, 8.5, -.6, 1.7, 0xf2f3f1, 0x8d9294); b.box(0, 1.0, -1, 8.6, .5, 21, 0x1b69a8); b.deck(1.7, 2.5, 7.4, 17, 0xf2f3f1, -2); b.deck(4.2, 2.2, 5.2, 5, 0xf2f3f1, 4); b.box(0, 4.2, -5, 6.8, .9, 9, 0xc9cdce); })],
  circ: [50, 12, () => build(b => { b.hull(50, 12, -.8, 2.8, 0xf4f4f0, 0x9aa0a2); b.box(0, 2.2, -1, 12.1, .45, 44, 0x2e8b57); b.deck(2.8, 2.7, 10.8, 38, 0xf4f4f0, -3); b.deck(5.5, 2.5, 10, 28, 0xf4f4f0, -5); b.box(0, 8, -8, 9, .25, 22, 0x2e8b57); b.deck(8, 2.3, 5, 4, 0xf4f4f0, 7); })],
  tug: [120, 14, () => build(b => { b.hull(24, 8.5, -.8, 2.4, 0x23262a, 0x7a3b2a); b.deck(2.4, 2.6, 6, 11, 0xc0392b, 0); b.deck(5, 2.5, 4.4, 4.4, 0xf0eee6, 2.5); b.box(0, 5, -3.5, 1.7, 4.5, 1.7, 0x1c1e20); b.box(0, -1, 50, 14, 3.4, 72, 0x51453c); for (let i = 0; i < 5; i++) b.box(0, 2.4, 22 + i * 14, 11, 1.6 + (i % 2) * .8, 11, [0x8f8878, 0x77705f][i % 2]); })],
  sail: [12, 4, () => build(b => { b.hull(12, 3.6, -.3, 1.1, 0xf4f4f2, 0xb58d5a); b.box(0, 1.1, -1, 1.8, .6, 4, 0xe7e7e2); b.box(0, 1.1, .6, .16, 14, .16, 0xc9ccce); b.quad([.05, 2, .4], [.05, 2, -4.8], [.05, 14.5, .4], [.05, 14.5, .4], 0xf7f6f0); b.quad([-.05, 2, -4.8], [-.05, 2, .4], [-.05, 14.5, .4], [-.05, 14.5, .4], 0xf7f6f0); b.quad([.05, 1.6, 5.4], [.05, 1.8, .9], [.05, 12.5, .8], [.05, 12.5, .8], 0xf7f6f0); b.quad([-.05, 1.8, .9], [-.05, 1.6, 5.4], [-.05, 12.5, .8], [-.05, 12.5, .8], 0xf7f6f0); })]
};
// kind, route, speed m/s, start (0 to 1), loop instead of going back and forth
const FLEET = [['si', 'si', 7.6, .12], ['si', 'si', 7.6, .83], ['cat', 'east', 10, .08], ['cat', 'east', 10, .55], ['cat', 'east', 10, .9], ['cat', 'week', 6.5, .3], ['cat', 'hob', 7.5, .15], ['cat', 'hob', 7.5, .7], ['circ', 'hud', 6, .28], ['tug', 'hud', 3.2, .5], ['cat', 'hud', 9, .12], ['circ', 'bay', 5, .2, 1], ['sail', 'bay', 2.2, .55, 1], ['sail', 'bay', 2.0, .72, 1], ['sail', 'hud', 2.1, .2]];
export function makeBoats(scene, calm) {
  const G = {}, C = {}, mat = propMaterial({ vertexColors: true, roughness: .55, side: THREE.DoubleSide }, 'boat'), B = [];
  // foam: a bright turbulent track behind the stern and two arms spreading from the bow. Leaves the water's alpha mark alone.
  const wm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -16, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { time: U.time, sunCol: U.sunCol, zenith: U.zenith, night: U.night, wh: { value: new THREE.Vector4() } },
    vertexShader: 'varying vec2 q;uniform vec4 wh;void main(){q=vec2(position.x*wh.x,position.z*wh.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(q.x,0.,q.y,1.);}',
    fragmentShader: `varying vec2 q;uniform vec4 wh;uniform float time,night;uniform vec3 sunCol,zenith;${NOISE}void main(){float L=wh.z,W=wh.w,z=-q.y,x=abs(q.x),s=z-L*.45,t=clamp(s/(wh.y*.94),0.,1.);
      float n=vn(vec2(q.x*.9,q.y*.35+time*3.))*.6+vn(vec2(q.x*2.7,q.y*1.1+time*5.))*.4;
      float core=(1.-smoothstep(W*.30,W*(.55+.5*t),x))*smoothstep(-.02,.02,t)*pow(1.-t,1.5)*(.35+.65*smoothstep(.15,.85,n+.30*(1.-t)));
      float b=z+L*.42,ax=W*.30+max(b,0.)*.17,arm=exp(-pow((x-ax)/(W*.10+b*.012+.25),2.))*smoothstep(1.,14.,b)*pow(1.-clamp(b/(wh.y*.8),0.,1.),1.8)*(.4+.6*smoothstep(.2,.8,n+.1));
      float a=clamp(core*.75+arm*.55,0.,.85);gl_FragColor=vec4((sunCol*.55+zenith*.55+.02)*(1.-night*.6),a);}` });
  for (const [k, r, v, at, loop] of FLEET) {
    const [L, W, f] = KIND[k], g = G[k] || (G[k] = f()), c = C[r] || (C[r] = new THREE.CatmullRomCurve3(R[r].map(p => { const q = LL(...p); return new THREE.Vector3(q[0], 0, -q[1]); }), false, 'centripetal')), len = c.getLength();
    const m = new THREE.Mesh(g, mat); m.castShadow = false; m.receiveShadow = false; const o = new THREE.Group(); o.add(m); const wl = Math.min(420, 60 + L * 3 + v * 9), w = new THREE.Mesh(new THREE.PlaneGeometry(2, 1).rotateX(-Math.PI / 2).translate(0, 0, -.5), wm.clone());
    for (const u of ['time', 'sunCol', 'zenith', 'night']) w.material.uniforms[u] = U[u]; w.material.uniforms.wh.value.set(W * 2 + wl * .2, wl, L, W); w.position.set(0, .12, L * .5); w.renderOrder = 1; w.frustumCulled = false; o.add(w); o.position.y = -.4; scene.add(o); B.push({ o, m, w, c, len, v, s: at * len * (loop ? 1 : 2), loop, ph: at * 9 });
  }
  const p = new THREE.Vector3(), t = new THREE.Vector3();
  return {
    list: B,
    step(dt, cam, time) {
      for (const b of B) {
        if (!calm) b.s += b.v * dt; const T = b.loop ? b.len : b.len * 2; b.s %= T; const back = !b.loop && b.s > b.len, u = Math.min(.9999, Math.max(.0001, (back ? T - b.s : b.s) / b.len));
        b.c.getPointAt(u, p); b.c.getTangentAt(u, t); if (back) t.negate(); const d = Math.hypot(p.x - cam.x, cam.y, p.z - cam.z); b.o.visible = d < 14000; if (!b.o.visible) continue;
        const h = Math.atan2(t.x, t.z), e = b.h === undefined ? h : b.h + Math.atan2(Math.sin(h - b.h), Math.cos(h - b.h)) * Math.min(1, dt * .35 + (calm ? 1 : 0)); b.h = e; b.o.position.x = p.x; b.o.position.z = p.z; b.o.rotation.y = e; b.m.rotation.z = Math.sin(time * .7 + b.ph) * (b.len < 1 ? 0 : .012); b.m.position.y = Math.sin(time * .9 + b.ph) * .12; b.w.visible = d < 9000;
      }
    }
  };
}
