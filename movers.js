// Shared by the cars and the people: a small shadow map drawn every frame, and soft marks on the ground under them.
import * as THREE from './lib/three.module.js';
import { U } from './materials.js';

// The city's own shadow map is only redrawn when you move, so anything that moves gets this second one.
// Meshes ship as base64 text: some hosts hand binary files out only as downloads.
export async function mesh(url) { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const s = atob(await r.text()), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; }

export function makeMovers(scene, renderer, touch, max) {
  const S = touch ? 1024 : 2048, depth = new THREE.DepthTexture(S, S, THREE.UnsignedIntType); depth.compareFunction = THREE.LessEqualCompare; depth.minFilter = depth.magFilter = THREE.LinearFilter;
  const rt = new THREE.WebGLRenderTarget(S, S, { depthTexture: depth, format: THREE.RedFormat, generateMipmaps: false });
  const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600), B = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), F = new THREE.Vector3(), R = new THREE.Vector3(), Up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3();
  U.tDyn.value = depth; { const t = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.clear(); renderer.setRenderTarget(t); }

  // ground marks. aK: x = kind (0 under a car, 1 under a person, 2 headlights, 3 tail lights), y = strength
  const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), aK = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); aK.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aK', aK);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute vec2 aK;varying vec2 vQ,vK;varying float vD;void main(){vQ=vec2(position.x,position.z);vK=aK;vec4 p=viewMatrix*instanceMatrix*vec4(position,1.);vD=-p.z;gl_Position=projectionMatrix*p;}',
    fragmentShader: `varying vec2 vQ,vK;varying float vD;void main(){float f=vK.y*(1.-smoothstep(70.,260.,vD)*.6);
      if(vK.x<.5){vec2 d=max(abs(vQ)-vec2(.52,.72),0.)/vec2(.48,.28);float a=1.-smoothstep(0.,1.,length(d));gl_FragColor=vec4(0.,0.,0.,a*f);}
      else if(vK.x<1.5){float a=1.-smoothstep(.1,1.,length(vQ));gl_FragColor=vec4(0.,0.,0.,a*a*f);}
      else if(vK.x<2.5){float t=(1.-vQ.y)*.5;vec2 q=vec2(abs(vQ.x)-.18-.12*t,t);float w=.16+.55*t;float a=exp(-q.x*q.x/(w*w))*smoothstep(0.,.10,t)*(1.-smoothstep(.12,1.,t))*(1.-smoothstep(.8,1.,abs(vQ.x)));gl_FragColor=vec4(vec3(1.,.93,.80)*a*f*.36,0.);}
      else{float a=pow(max(0.,1.-length(vQ)),1.6);gl_FragColor=vec4(vec3(1.,.07,.03)*a*f*.7,0.);}
      #include <colorspace_fragment>
    }`
  });
  const marks = new THREE.InstancedMesh(g, mat, max); marks.count = 0; marks.frustumCulled = false; marks.renderOrder = 1; marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(marks); let n = 0;
  const M = new THREE.Matrix4();
  return {
    scene: sc, reach: 0,
    begin() { n = 0; },
    // m: the mover's own matrix; the mark is pushed along its forward axis and scaled to half extents hx, hz
    mark(m, kind, k, hx, hz, fwd = 0, lift = .03) { if (n >= max || k < .01) return; const a = M.copy(m).elements, e = m.elements, l = Math.hypot(e[8], e[9], e[10]) || 1; a[12] += e[8] / l * fwd + e[4] / Math.hypot(e[4], e[5], e[6]) * lift; a[13] += e[9] / l * fwd + lift; a[14] += e[10] / l * fwd; const sx = hx / (Math.hypot(e[0], e[1], e[2]) || 1), sz = hz / l; a[0] *= sx; a[1] *= sx; a[2] *= sx; a[8] *= sz; a[9] *= sz; a[10] *= sz; M.toArray(marks.instanceMatrix.array, n * 16); aK.setXY(n++, kind, k); },
    end() { marks.count = n; marks.visible = n > 0; if (n) { marks.instanceMatrix.needsUpdate = aK.needsUpdate = true; } },
    // draw the moving shadows for a square of half width r around x, y (scene space)
    render(view, on, x, y, z, r) {
      const p = U.dynP.value; if (!on) { p.x = 0; return; }
      F.copy(U.sunDir.value).normalize(); R.crossVectors(Y, F).normalize(); Up.crossVectors(F, R); const tx = 2 * r / S; P.set(x, y, z); // snap to texels so the edges do not crawl
      const a = Math.round(P.dot(R) / tx) * tx, b = Math.round(P.dot(Up) / tx) * tx, c = P.dot(F); P.set(0, 0, 0).addScaledVector(R, a).addScaledVector(Up, b).addScaledVector(F, c + 260);
      cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.near = 1; cam.far = 520; cam.position.copy(P); cam.up.copy(Up); cam.lookAt(P.x - F.x, P.y - F.y, P.z - F.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      const t = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(t);
      U.dynM.value.copy(B).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse).multiply(view.matrixWorld); p.set(1, tx * 1.3, 1 / S, Math.max(.0006, tx / 520 * 1.5));
    }
  };
}
