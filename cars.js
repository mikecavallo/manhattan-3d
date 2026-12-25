// The traffic: real car bodies with painted panels, dark glass, lamps and wheels that turn.
// Meshes come from Open Robotics models released to the public domain (CC0), reworked by tools/movers/cars.py and carpack.py.
import * as THREE from './lib/three.module.js';
import { U, NOISE, addGlow } from './materials.js';
import { mesh } from './movers.js';

// g: mesh, tex: paint and lamp maps, s: scale, len: bumper to bumper
const T = [
  { g: 0, tex: 'sedan', s: [1, 1, 1] }, { g: 1, tex: 'hatch', s: [.93, 1, 1.04] }, { g: 1, tex: 'hatch', s: [.98, 1.12, 1.16] }, { g: 2, tex: 'pickup', s: [.92, 1, 1] },
  { g: 3, tex: 'truck', s: [.84, 1.04, 1] }, { g: 3, tex: 'ambulance', s: [.8, .95, .88] }, { g: 4, tex: 'bus', s: [.98, .9, .98], bus: 1 }, { g: 5, tex: 'fire', s: [.8, 1, .92] }];
const TAXI = 0xf0a800, GREEN = 0x7fb52c, COLORS = [0xe9eaeb, 0xe9eaeb, 0xb4b8bc, 0x8b9095, 0x55595e, 0x2c2f33, 0x101114, 0x1b2b48, 0x5e1218, 0x38465a, 0x3a3f36];
const HI = 34, pick = a => a[Math.random() * a.length | 0];

export function makeCars(scene, movers, touch) {
  const cap = touch ? 60 : 160, hiCap = touch ? 14 : 40; let kit = null, asked = 0;
  async function load() {
    const J = await (await fetch('data/cars/cars.json')).json(), aniso = touch ? 2 : 8;
    const tex = async n => { const b = await createImageBitmap(await (await fetch(`data/cars/${n}.webp`)).blob(), touch ? { resizeWidth: 512, colorSpaceConversion: 'none' } : { colorSpaceConversion: 'none' }), t = new THREE.Texture(b); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = aniso; t.onUpdate = () => { b.close(); t.onUpdate = null; }; t.needsUpdate = true; return t; };
    const [wheels, geos, ...maps] = await Promise.all([tex('wheels'), Promise.all(J.map(async (m, i) => {
      const ab = await mesh(`data/cars/${i}.txt`), [nv, a, b] = new Uint32Array(ab, 0, 3), D = new DataView(ab, 12, nv * 20), po = new Int16Array(nv * 4), no = new Int8Array(nv * 4), uv = new Uint16Array(nv * 2), ax = new Int16Array(nv * 2);
      for (let k = 0; k < nv; k++) { const o = k * 20; for (let c = 0; c < 3; c++) { po[k * 4 + c] = D.getInt16(o + c * 2, true); no[k * 4 + c] = D.getInt8(o + 8 + c); } po[k * 4 + 3] = D.getUint8(o + 11); uv[k * 2] = D.getUint16(o + 12, true); uv[k * 2 + 1] = D.getUint16(o + 14, true); ax[k * 2] = po[k * 4 + 3] === 2 ? -9 : D.getInt16(o + 16, true); ax[k * 2 + 1] = D.getInt16(o + 18, true); }
      const at = { position: new THREE.BufferAttribute(po, 4), normal: new THREE.BufferAttribute(no, 4, true), aU: new THREE.BufferAttribute(uv, 2, true), aX: new THREE.BufferAttribute(ax, 2) }, all = new Uint16Array(ab.slice(12 + nv * 20));
      return { at, hi: new THREE.BufferAttribute(all.slice(0, a), 1), lo: new THREE.BufferAttribute(all.slice(a, a + b), 1) };
    })), ...T.map(t => tex(t.tex))]);
    // wheels roll about their own axle and the front pair steers
    const VERT = `attribute vec2 aX;attribute vec4 iS;varying vec3 vP;
      vec3 axle(vec3 p,vec2 c,float k){float a=iS.x,s=sin(a),q=cos(a);vec2 d=p.yz-c*k;p.yz=vec2(d.x*q-d.y*s,d.x*s+d.y*q)+c*k;return p;}
      vec3 steer(vec3 p,vec3 o,float k){float a=iS.y*step(0.,o.z),s=sin(a),q=cos(a);p-=o*k;return vec3(p.x*q+p.z*s,p.y,p.z*q-p.x*s)+o*k;}
      `, SC = '2.5e-4', body = `vec3 transformed=position*${SC};if(wh){vec2 c=aX*${SC};transformed=steer(axle(transformed,c,1.),vec3(sign(transformed.x)*.8,c),1.);}`;
    const mat = (i, hi) => {
      const o = { roughness: .5, metalness: 0, side: THREE.DoubleSide }, m = hi ? new THREE.MeshPhysicalMaterial({ ...o, clearcoat: 1, clearcoatRoughness: .03 }) : new THREE.MeshStandardMaterial(o); m.envMapIntensity = 1.15;
      addGlow(m, 'car' + (hi ? 1 : 0) + (T[i].bus ? 'b' : ''), s => {
        Object.assign(s.uniforms, { tCar: { value: maps[i] }, tWheel: { value: wheels }, horizon: U.horizon });
        s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT}attribute vec2 aU;attribute vec3 iC;varying vec2 vU;varying vec3 vC,vS;varying float vK;`)
          .replace('#include <beginnormal_vertex>', 'bool wh=aX.x>0.;vec3 objectNormal=normal;if(wh)objectNormal=steer(axle(normal,vec2(0.),0.),vec3(0.,0.,aX.y),0.);vU=aU;vC=iC;vS=iS.yzw;vK=wh?1.:aX.x<0.?2.:0.;vP=position*2.5e-4;')
          .replace('#include <begin_vertex>', body);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D tCar,tWheel;uniform vec3 horizon;varying vec2 vU;varying vec3 vC,vS,vP;varying float vK;float cGlass=0.,cPaint=0.;vec3 cLamp=vec3(0.);\n${NOISE}
          // what a car on a Manhattan street mirrors: sky above, walls at the sides, asphalt below
          vec3 street(vec3 sky,vec3 r,float ro){float az=atan(r.x,r.z)*3.2,h=.34+.55*vn(vec2(az*1.3,3.)),w=1.-smoothstep(h-.04-ro*.6,h+.04+ro*.6,r.y);
            vec2 c=vec2(az*7.,r.y*22.);vec2 cw=fwidth(c);float fine=1.-smoothstep(.25,.9,max(cw.x,cw.y)),win=mix(.35,smoothstep(.28,.46,fract(c.x))*smoothstep(.32,.5,fract(c.y)),fine);vec3 wall=horizon*(.20+.16*vn(vec2(az*4.,1.)))*(1.-.17*win*(1.-ro))+vec3(1.,.72,.42)*night*(.05+.20*win*mix(.4,step(.6,h21(floor(c))),fine)*(1.-ro));
            wall=mix(wall,horizon*.085+vec3(.05,.035,.02)*night,smoothstep(.03,-.10-ro*.3,r.y));return mix(sky,wall+glowAt(vWg+vec3(r.x,0.,r.z)*12.,vec3(0.),.03)*.16*smoothstep(-.12,.3,r.y),w);}`)
          .replace('#include <map_fragment>', `if(vK>1.5){cGlass=1.;diffuseColor=vec4(.012,.015,.017,1.);}else if(vK>.5){diffuseColor=vec4(texture2D(tWheel,vU).rgb*1.25,1.);}else{
            vec3 t=texture2D(tCar,vec2(vU.x,vU.y*.66667)).rgb,k=pow(texture2D(tCar,vec2(vU.x*.5,.66667+vU.y*.33333)).rgb,vec3(.4545));cPaint=pow(texture2D(tCar,vec2(.5+vU.x*.5,.66667+vU.y*.33333)).r,.4545);k=smoothstep(.42,.72,k);cGlass=k.r;cLamp=vec3(k.g,k.b,0.)*(1.-cGlass);
            vec3 pc=vC;
            #ifdef BUS
            pc=mix(vec3(.030,.085,.27),vec3(.72,.74,.76),smoothstep(2.98,3.02,vP.y));pc=mix(pc,vec3(.85,.55,.03),step(.98,vP.y)*step(vP.y,1.10));
            #endif
            float ao=mix(.42,1.,pow(dot(t,vec3(.33)),.55));vec3 c=mix(t,pc*ao,cPaint);c=mix(c,vec3(.012,.015,.017),cGlass);c=mix(c,vec3(.55)+t*.4,cLamp.x*.5);diffuseColor=vec4(c,1.);}`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vK>.5&&vK<1.5?.55:mix(mix(.62,.38,cPaint),.06,max(cGlass,max(cLamp.x,cLamp.y)));')
          .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat=vK>.5&&vK<1.5?0.:max(cPaint,max(cGlass,cLamp.y));\n#endif')
          .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n{vec3 wr=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix);radiance=street(radiance,wr,material.roughness);
            #ifdef USE_CLEARCOAT
            clearcoatRadiance=street(clearcoatRadiance,wr,.02);
            #endif
            }`)
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=cLamp.x*vec3(1.,.95,.86)*(.35+7.*night)*(1.-.93*vS.z)+cLamp.y*vec3(1.,.035,.02)*(.03+(1.5*night+(3.+3.*night)*vS.y)*(1.-vS.z));');
        if (T[i].bus) s.fragmentShader = '#define BUS\n' + s.fragmentShader;
      });
      return m;
    };
    const dep = new THREE.ShaderMaterial({ colorWrite: false, side: THREE.DoubleSide, vertexShader: `attribute vec2 aX;void main(){gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position*${SC},1.);}`, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}' });
    const ms = T.map((t, i) => [0, 1, 2].map(l => { // near, far, shadow
      const G = geos[t.g], g = new THREE.BufferGeometry(), n = l ? cap : hiCap; for (const k in G.at) g.setAttribute(k, G.at[k]); g.setIndex(l ? G.lo : G.hi);
      if (l < 2) { g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('iS', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)); }
      const o = new THREE.InstancedMesh(g, l === 2 ? dep : mat(i, !l), n); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.count = 0; o.visible = false; o.frustumCulled = false; o.receiveShadow = true; o.cap = n; (l === 2 ? movers.scene : scene).add(o); return o;
    }));
    // roof light for the cabs
    const c = document.createElement('canvas'); c.width = 128; c.height = 48; const x = c.getContext('2d'); x.fillStyle = '#fff3cf'; x.fillRect(0, 0, 128, 48); x.fillStyle = '#17130a'; x.font = '800 36px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('TAXI', 64, 26); const lt = new THREE.CanvasTexture(c); lt.colorSpace = THREE.SRGBColorSpace;
    const lm = new THREE.MeshStandardMaterial({ map: lt, emissiveMap: lt, emissive: 0xfff0cc, emissiveIntensity: .25, roughness: .4 }), lg = new THREE.CylinderGeometry(.5, .62, 1, 4, 1).rotateY(Math.PI / 4).scale(.60, .15, .24).translate(0, .06, 0); { const p = lg.attributes.position, u = lg.attributes.uv, n = lg.attributes.normal; for (let i = 0; i < p.count; i++) Math.abs(n.getZ(i)) > .5 ? u.setXY(i, (n.getZ(i) > 0 ? 1 : -1) * p.getX(i) / .5 + .5, p.getY(i) / .15 + .1) : u.setXY(i, .02, .02); }
    const roof = new THREE.InstancedMesh(lg, lm, cap); roof.count = 0; roof.frustumCulled = false; roof.receiveShadow = true; scene.add(roof);
    J.forEach((j, i) => T.forEach(t => { if (t.g === i) Object.assign(t, { len: j.L * t.s[2], w: j.W * t.s[0], h: j.H * t.s[1], wb: j.axles, r: j.axles[0][1] * t.s[1] }); }));
    // parked rows further down the street: one static batch per body, refilled only when the viewer has moved on
    const st = T.map((t, i) => { if (i > 4) return null; const G = geos[t.g], g = new THREE.BufferGeometry(), n = touch ? 50 : 190; for (const k in G.at) g.setAttribute(k, G.at[k]); g.setIndex(G.lo); g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('iS', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); const o = new THREE.InstancedMesh(g, ms[i][1].material, n); o.count = 0; o.cap = n; o.frustumCulled = false; o.receiveShadow = true; scene.add(o); return o; });
    kit = { ms, roof, lm, st };
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color(); let view = null;
  return {
    get ready() { return !!kit; }, get kit() { return kit; }, types: T,
    load() { if (!asked) { asked = 1; load().catch(e => console.warn('The cars did not load: ' + e.message)); } },
    // choose a vehicle for a road with n lanes; uptown the cabs are green
    pick(n, y) {
      let r = Math.random(), t, c, v = 7.2 + Math.random() * 1.6, cab = 0; const car = () => Math.random() < .42 ? 0 : Math.random() < .8 ? 2 : 1;
      if ((r -= .25) < 0) { t = Math.random() < .4 ? 0 : 2; c = y > 3270 && Math.random() < .6 ? GREEN : TAXI; cab = 1; }
      else if ((r -= .22) < 0) { t = Math.random() < .35 ? 0 : 2; c = 0x0b0c0e; } else if ((r -= .38) < 0) { t = car(); c = pick(COLORS); } else if ((r -= .035) < 0) { t = 3; c = pick(COLORS); }
      else if ((r -= .065) < 0) { t = 4; c = Math.random() < .75 ? 0xeceded : pick([0x7a1f22, 0x24406b, 0xd9b13a, 0x3c5a3e]); v = 6.5; } else if ((r -= .035) < 0 && n > 2) { t = 6; c = 0xffffff; v = 6; } else if ((r -= .008) < 0) { t = 5; c = 0xffffff; } else if ((r -= .005) < 0 && n > 1) { t = 7; c = 0xffffff; } else { t = car(); c = pick(COLORS); }
      return { t, c, v, cab, len: T[t].len || 4.6 };
    },
    begin(cam) { view = cam; if (!kit) return; for (const a of kit.ms) for (const o of a) o.count = 0; kit.roof.count = 0; const e = cam.matrixWorld.elements; view.f = [-e[8], -e[9], -e[10]]; view.k = Math.cos(Math.min(1.5, Math.atan(Math.hypot(1, cam.aspect) * Math.tan(cam.fov * Math.PI / 360)) + .1)); kit.lm.emissiveIntensity = .2 + 2.2 * U.night.value; },
    // c: { t, c, cab, x, y, h, spin, turn, brake, off } (off: parked, lights out)
    add(c, height) {
      if (!kit) return; const t = T[c.t], hx = Math.cos(c.h), hy = Math.sin(c.h), f = t.wb[1][0] * t.s[2], b = t.wb[0][0] * t.s[2], zf = height(c.x + hx * f, c.y + hy * f), zr = height(c.x + hx * b, c.y + hy * b), p = Math.atan2(zf - zr, f - b), z = zr - (zf - zr) / (f - b) * b, cp = view.position;
      const X = c.x - cp.x, Y = z + 1 - cp.y, Z = -c.y - cp.z, D = Math.hypot(X, Y, Z), n0 = U.night.value;
      E.set(-p + (c.brake || 0) * .012, c.h + Math.PI / 2, 0); Q.setFromEuler(E); M.compose(v.set(c.x, z, -c.y), Q, s.set(...t.s)); col.set(c.c);
      if (D < 260) { movers.mark(M, 0, .72, t.w * .5 + .32, t.len * .5 + .35, 0, .025); if (n0 > .05 && !c.off) { movers.mark(M, 2, .26 * n0, 2.8, 5.4, t.len * .5 + 4.7, .035); movers.mark(M, 3, (.03 + .07 * (c.brake || 0)) * n0, 1.2, 1.7, -t.len * .5 - .7, .035); } }
      const put = o => { if (o.count >= o.cap) return; const n = o.count++, g = o.geometry.attributes; M.toArray(o.instanceMatrix.array, n * 16); if (g.iC) { g.iC.setXYZ(n, col.r, col.g, col.b); g.iS.setXYZW(n, (c.spin || 0) / t.r, c.turn || 0, c.brake || 0, c.off || 0); } };
      const K = kit.ms[c.t]; if (D < movers.reach) put(K[2]); if (D > 9 && (X * view.f[0] + Y * view.f[1] + Z * view.f[2]) / D < view.k) return;
      put(K[D < (touch ? 16 : HI) && K[0].count < K[0].cap ? 0 : 1]);
      if (c.cab && D < 140 && kit.roof.count < cap) { const l = v.set(0, t.h / t.s[1] - .035, t.g ? -.15 : -.25).applyMatrix4(M); M.setPosition(l); const a = M.elements; for (let i = 0; i < 3; i++) { const k = 1 / t.s[i]; a[i * 4] *= k; a[i * 4 + 1] *= k; a[i * 4 + 2] *= k; } M.toArray(kit.roof.instanceMatrix.array, kit.roof.count++ * 16); }
    },
    park(L, height) {
      if (!kit) return; for (const o of kit.st) if (o) o.count = 0;
      for (const c of L) { const o = kit.st[c.t], t = T[c.t]; if (!o || o.count >= o.cap) continue; const n = o.count++, hx = Math.cos(c.h), hy = Math.sin(c.h), zf = height(c.x + hx * 1.4, c.y + hy * 1.4), zr = height(c.x - hx * 1.4, c.y - hy * 1.4);
        E.set(-Math.atan2(zf - zr, 2.8), c.h + Math.PI / 2, 0); M.compose(v.set(c.x, (zf + zr) / 2, -c.y), Q.setFromEuler(E), s.set(...t.s)); o.setMatrixAt(n, M); col.set(c.c); const g = o.geometry.attributes; g.iC.setXYZ(n, col.r, col.g, col.b); g.iS.setXYZW(n, c.spin, c.turn, 0, 1); }
      for (const o of kit.st) if (o) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = o.geometry.attributes.iC.needsUpdate = o.geometry.attributes.iS.needsUpdate = true; }
    },
    end() { if (!kit) return; for (const a of kit.ms) for (const o of a) { o.visible = o.count > 0; if (!o.visible) continue; o.instanceMatrix.needsUpdate = true; const g = o.geometry.attributes; if (g.iC) g.iC.needsUpdate = g.iS.needsUpdate = true; } kit.roof.visible = kit.roof.count > 0; kit.roof.instanceMatrix.needsUpdate = true; }
  };
}
