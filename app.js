import { record, rentPane, ownPane, worksPane } from './records.js';
import * as THREE from './lib/three.module.js';
import { makeBoats } from './boats.js';
import { makeTour } from './tour.js';
import { AR as ARND, AROUND, outerMaterial, makeAround } from './around.js';
import { U, buildingMaterial, groundMaterial, waterMaterial, skyMaterial, treeMaterial, storeMaterial, propMaterial, loadGround, marqueeMaterial, bladeMaterial, LOGO } from './materials.js';
import { timesSquare } from './times.js';
import { dataRows, lmOf } from './landmarks.js';
import { CONTACT, ASKING_RENTS } from './config.js'; if (!ASKING_RENTS) document.querySelectorAll('.asking').forEach(e => e.remove());
import { makeCrowd } from './people.js';
import { loadWalls } from './facade.js';
import { makeDetails } from './details.js';
import { makeMovers } from './movers.js';
import { makeCars } from './cars.js';
import { makeWest } from './west.js';
import { makePost } from './post.js';
import { makeStreet } from './street.js';
import { makeWindows, facing, hoursT } from './window.js';
import { makeLayers } from './layers.js';
import { makeWeather } from './weather.js';
import { makeReport } from './report.js';

const $ = id => document.getElementById(id), TS = 512, N = 65;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const touch = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const fail = m => { if (!$('load')) return say(m); $('load').classList.add('err'); $('loadt').textContent = m; };

/* ---------- renderer ---------- */
let renderer;
const fancy = !touch && !/[?&]plain/.test(location.search); // phones keep the direct path: no second pass, less heat
try { renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: !fancy, powerPreference: 'high-performance' }); }
catch (e) { fail('This needs WebGL 2, and this browser has it turned off. Try Chrome, Edge, Firefox or Safari with hardware acceleration on.'); throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const maxTex = Math.min(renderer.capabilities.maxTextureSize, touch ? 1536 : 3072);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, 1, 1, 40000), post = fancy ? makePost(renderer, touch) : null;
scene.fog = new THREE.FogExp2(0xbcd0e0, .00007);
const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
const SM = touch ? 2048 : 4096; sun.shadow.mapSize.set(SM, SM); sun.shadow.bias = -.0004; sun.shadow.normalBias = .35;
const hemi = new THREE.HemisphereLight(0xffffff, 0x777777, 1); scene.add(sun, sun.target, hemi);
const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), skyMaterial()); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(sky.geometry, sky.material));
const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null;
let dpr = Math.min(devicePixelRatio || 1, touch ? 1.5 : 1.75);
function size() { document.body.classList.toggle('touch', touch); document.body.classList.toggle('compact', touch && Math.min(innerWidth, innerHeight) < 600); renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', () => { size(); frameView(); }); size();

/* ---------- time of day ---------- */
let hour = 18.9, envT = 0, wx = null;
const cA = new THREE.Color(), cB = new THREE.Color();
const mixc = (o, a, b, t) => o.copy(cA.set(a)).lerp(cB.set(b), clamp(t, 0, 1));
// fog is mixed in after tone mapping, so give it the color the sky ends up with at the horizon
function aces(c, e) {
  const k = e / .6, r = c.r * k, g = c.g * k, b = c.b * k, f = v => (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .4329510) + .238081);
  const x = f(.59719 * r + .35458 * g + .04823 * b), y = f(.076 * r + .90834 * g + .01566 * b), z = f(.0284 * r + .13383 * g + .83777 * b), q = v => clamp(v, 0, 1);
  return c.setRGB(q(1.60475 * x - .53108 * y - .07367 * z), q(-.10208 * x + 1.10813 * y - .00605 * z), q(-.00327 * x - .07276 * y + 1.07602 * z));
}
function setHour(h) {
  hour = h;
  const cold = U.season.value > 2.5, cl = U.cloud.value, lat = 40.76 * Math.PI / 180, dec = (cold ? -23 : U.season.value > 1.5 ? -7 : 17) * Math.PI / 180, H = (h - (cold ? 12 : 13)) * Math.PI / 12;   // early May or August, mid-October, late December
  const alt = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.cos(dec) * Math.sin(H), Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.sin(lat) * Math.cos(H));
  const d = U.sunDir.value.set(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt));
  const s = Math.sin(alt), day = clamp((s + .06) / .22, 0, 1), gold = clamp(1 - Math.abs(s - .06) / .22, 0, 1), night = 1 - clamp((s + .10) / .24, 0, 1);
  U.night.value = night;
  // dusk is the band of color on the sun's side of the sky; it peaks as the sun touches the horizon and is gone when it is well down
  const dk = clamp(1 - Math.abs(s - .02) / .24, 0, 1) * clamp((s + .26) / .2, 0, 1) * (1 - cl);
  mixc(U.zenith.value, 0x070b19, 0x2a65ae, clamp((s + .16) / .34, 0, 1)).lerp(cB.set(0x2b4f9c), dk * .45); mixc(U.horizon.value, 0x2a2632, 0xb4cbdc, clamp((s + .14) / .36, 0, 1)).lerp(cB.set(0xe0c3ae), dk * .38);
  U.dusk.value.set(0xff7d28).lerp(cB.set(0xffb55e), clamp(s * 3.5, 0, 1)).multiplyScalar(dk * lerp(.55, .8, day));
  mixc(U.sunCol.value, 0xff8a45, 0xfff2df, s * 2.4).multiplyScalar(day);
  if (cl) { const z = U.zenith.value, o = U.horizon.value, g = (z.r * .3 + z.g * .6 + z.b * .1) * .35 + (o.r * .3 + o.g * .6 + o.b * .1) * .65; z.lerp(cA.setRGB(g * .74 + night * .012, g * .77 + night * .008, g * .82 + night * .006), cl); o.lerp(cA.setRGB(g * .97 + night * .022, g + night * .015, g * 1.04 + night * .010), cl); U.sunCol.value.multiplyScalar(1 - .97 * cl); }
  const lit = s > -.03;
  sun.color.copy(mixc(cA.clone(), 0xff8a42, 0xfff0dc, s * 2.1)); sun.intensity = (lit ? (3.5 + 1.1 * gold) * clamp((s + .03) / .16, 0, 1) : .13) * (1 - .93 * cl);
  if (!lit) { sun.color.set(0x8aa2d8); d.set(.4, .75, .5).normalize(); }
  hemi.color.copy(U.zenith.value).lerp(U.horizon.value, .7); { const l = hemi.color.r * .25 + hemi.color.g * .65 + hemi.color.b * .1; hemi.color.lerp(cA.setRGB(l * 1.04, l, l * .95), .72 * day); } hemi.groundColor.set(0x6d675e).multiplyScalar(.3 + .7 * day); hemi.intensity = lerp(.42, 2.35 + cl * .25, day) * (1 - .30 * gold * day * (1 - cl));
  renderer.toneMappingExposure = lerp(1.05, .82, day) * (rig && rig.mode === 'street' ? 1.28 : 1); scene.fog.color.copy(U.horizon.value); post || aces(scene.fog.color, renderer.toneMappingExposure);
  clearTimeout(envT); envT = setTimeout(() => { const o = envRT; envRT = pmrem.fromScene(envScene, 0, .1, 10); scene.environment = envRT.texture; scene.environmentIntensity = lerp(.5, .42, 1 - U.night.value); o && o.dispose(); }, envRT ? 90 : 0);
  shadowDirty = true;
  const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60); $('clock').textContent = ((hh + 11) % 12 + 1) + ':' + String(mm).padStart(2, '0') + (hh < 12 ? ' am' : ' pm');
}
let shadowDirty = true;

/* ---------- data + workers ---------- */
const tiles = new Map(), blockOf = new Map();
let index, streets = {}, roads = [], subway = [], labels = [], loadedB = 0, totalB = 0;
const nW = clamp((navigator.hardwareConcurrency || 4) - 1, 1, touch ? 2 : 4);
const workers = Array.from({ length: nW }, () => { const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); w.onmessage = onWorker; w.onerror = e => fail('The model loader stopped: ' + (e.message || 'worker blocked') + '. Reload to try again.'); return w; });
const wOf = k => { const [i, j] = k.split('_').map(Number); return workers[Math.abs(Math.floor(i / 3) * 7 + Math.floor(j / 3) * 13) % nW]; };
const J = async f => { const r = await fetch('data/' + f); if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); };

const gMat = groundMaterial(ARND, AROUND, fancy), wMat = waterMaterial(fancy);
const shoreMat = new THREE.MeshStandardMaterial({ color: 0x77716a, roughness: 1, side: THREE.DoubleSide });
const ctxMat = outerMaterial(), wide = makeAround(scene, touch, renderer.capabilities.maxTextureSize);
const world = new THREE.Group(); scene.add(world);
const sea = new THREE.Mesh(new THREE.PlaneGeometry(90000, 90000).rotateX(-Math.PI / 2), wMat); sea.position.y = -.4; sea.receiveShadow = true; sea.renderOrder = -5; scene.add(sea);

function geom(g, building) {
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.BufferAttribute(g.pos, 3));
  if (g.nor) o.setAttribute('normal', new THREE.BufferAttribute(g.nor, 3, true)); else { o.setIndex(new THREE.BufferAttribute(g.idx, 1)); o.computeVertexNormals(); }
  if (building) { o.setAttribute('aUv', new THREE.BufferAttribute(g.uv, 2)); o.setAttribute('aB', new THREE.BufferAttribute(g.bid, 1)); }
  if (g.col) o.setAttribute('color', new THREE.BufferAttribute(g.col, 3, true));
  o.setIndex(new THREE.BufferAttribute(g.idx, 1)); o.computeBoundingSphere(); o.computeBoundingBox();
  return o;
}
function groundGeo(h, step) {
  const m = 64 / step + 1, P = [], T = [], I = [];
  for (let r = 0; r < m; r++) for (let c = 0; c < m; c++) { P.push(c * step * 8, h[r * step * N + c * step], -r * step * 8); T.push(c / (m - 1), 1 - r / (m - 1)); }
  for (let r = 0; r < m - 1; r++) for (let c = 0; c < m - 1; c++) { const k = r * m + c; I.push(k, k + 1, k + m + 1, k, k + m + 1, k + m); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); o.setIndex(I); o.computeVertexNormals(); return o;
}
function dataTex(b) { const r = dataRows(b), t = new THREE.DataTexture(r.data, r.w, r.h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }
let tileId = 0;
function onWorker(e) {
  const m = e.data;
  if (m.t === 'bytes') { loadedB += m.n; progress(); }
  else if (m.t === 'tile') addTile(m);
  else if (m.t === 'near') {
    const t = tiles.get(m.k); t.nearReq = false; if (!t.wantNear) return;
    t.roof = m.top; t.near = new THREE.Mesh(geom(m.g, true), t.mat); t.near.castShadow = t.near.receiveShadow = true; t.near.userData.t = t; t.grp.add(t.near); if (t.far) t.far.visible = false; shadowDirty = true;
  } else if (m.t === 'paint') {
    const t = tiles.get(m.k); t.painting = 0; const x = new THREE.Texture(m.bmp); x.flipY = false; x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = m.size > 500 ? 8 : 2; x.needsUpdate = true;
    x.onUpdate = () => { m.bmp.close && m.bmp.close(); x.onUpdate = null; }; x.addEventListener('dispose', () => m.bmp.close && m.bmp.close()); // also when it is replaced before it was ever drawn
    if (t.gm.map) t.gm.map.dispose(); const first = !t.gm.map; t.gm.map = x; t.gsize = m.size; if (first) t.gm.needsUpdate = true; t.ground.visible = true;
  } else if (m.t === 'detail') { // sharp ground patch under the camera
    const t = tiles.get(m.k); t.detReq = 0; const x = new THREE.Texture(m.bmp); x.flipY = false; x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; x.needsUpdate = true; x.onUpdate = () => { m.bmp.close && m.bmp.close(); x.onUpdate = null; };
    if (m.mask) { const y = new THREE.Texture(m.mask); y.flipY = false; y.generateMipmaps = true; y.anisotropy = 8; y.needsUpdate = true; y.onUpdate = () => { m.mask.close && m.mask.close(); y.onUpdate = null; }; if (t.det.tMask.value) t.det.tMask.value.dispose(); t.det.tMask.value = y; }
    if (m.dir) { if (t.det.tDir.value) t.det.tDir.value.dispose(); const d = t.det.tDir.value = new THREE.DataTexture(m.dir, 64, 64, THREE.RedFormat); d.needsUpdate = true; }
    if (t.det.tDet.value) t.det.tDet.value.dispose(); t.det.tDet.value = x; t.detAt = m.sub.join(); t.det.detR.value.set(t.x0 + m.sub[0], -(t.y0 + m.sub[1] + m.sub[2]), m.sub[2], m.mask ? 2 : 1);
  } else if (m.t === 'tops') { const t = tiles.get(m.k); t.tops = m.top; t.topReq && t.topReq[1](); t.topReq = null;
  } else if (m.t === 'curb') {
    const t = tiles.get(m.k), o = new THREE.BufferGeometry(); t.curbReq = 0; o.setAttribute('position', new THREE.BufferAttribute(m.g.pos, 3)); o.setAttribute('normal', new THREE.BufferAttribute(m.g.nor, 3)); o.setAttribute('uv', new THREE.BufferAttribute(m.g.uv, 2)); o.setIndex(new THREE.BufferAttribute(m.g.idx, 1)); o.computeBoundingSphere();
    if (t.curb) return; t.curb = new THREE.Mesh(o, t.gm); t.curb.receiveShadow = true; t.grp.add(t.curb);
  } else if (m.t === 'blockdone') { blocksDone++; landed(m.id); progress(); pump(); }
  else if (m.t === 'error') { console.error(m.msg); if (m.of && m.of.t === 'block') { if ((m.of.tries = (m.of.tries || 0) + 1) < 3) { setTimeout(() => wOf(m.of.id).postMessage(m.of), 1200); } else { failed++; blocksDone++; progress(); landed(m.of.id); pump(); } } }
}
let dropShores = false, blocksDone = 0, blocksAll = 1, failed = 0, nb = 0, opened = false, coverT = 0, showed; const shown = new Promise(r => { showed = r; });
function progress() {
  const p = totalB ? loadedB / totalB : 0; if ($('load')) { const n = first && first.hold && blocks.length && blocks.filter(q => inReach(q, first.x, first.y, first.R)); $('bar').style.width = ((n ? n.filter(q => inBlocks.has(q.id)).length / n.length : p) * 100).toFixed(1) + '%'; $('loadt').textContent = first && first.hold ? first.say : nb ? nb.toLocaleString() + ' buildings placed' : 'Reading city records'; } $('mini').textContent = p < 1 || blocksDone < blocksAll ? Math.min(99, Math.round(p * 100)) + '% of the island loaded' : failed ? failed + ' areas failed to load. Reload to retry.' : '';
  if (!opened && (first ? !first.hold : p > .3)) { opened = true; showed(); $('load').classList.add('out'); setTimeout(() => $('load').remove(), 900); }
}
function addTile(m) {
  const t = { ...m, id: ++tileId, x0: m.i * TS, y0: m.j * TS, grp: new THREE.Group() };
  t.grp.position.set(t.x0, 0, -t.y0); world.add(t.grp); tiles.set(m.k, t); wide.cover(m.i, m.j);
  t.gm = gMat.clone(); t.det = { tDet: { value: null }, tMask: { value: null }, tDir: { value: null }, detR: { value: new THREE.Vector4(0, 0, 1, 0) }, ctxK: { value: m.core ? 0 : 1 } }; t.gm.onBeforeCompile = s => { gMat.onBeforeCompile(s); Object.assign(s.uniforms, t.det); }; t.gm.customProgramCacheKey = gMat.customProgramCacheKey;
  t.ground = new THREE.Mesh(groundGeo(m.h, m.core ? 2 : 8), t.gm); t.ground.receiveShadow = true; t.ground.visible = false; t.grp.add(t.ground); t.gres = m.core ? 2 : 8;
  if (m.shore && m.shore.idx.length) { const s = new THREE.Mesh(geom(m.shore), shoreMat); s.receiveShadow = true; t.shorem = s; s.visible = m.core || !dropShores; t.grp.add(s); }
  if (m.water) { const w = new THREE.Mesh(geom({ pos: m.water.pos, idx: m.water.idx }), wMat); w.receiveShadow = true; const s = new THREE.Mesh(geom({ pos: m.water.spos, idx: m.water.sidx }), shoreMat); t.grp.add(w, s); }
  if (m.ctx) { t.ctxm = new THREE.Mesh(geom(m.ctx), ctxMat); t.grp.add(t.ctxm); }
  if (m.b) {
    nb += m.b.length; t.mat = buildingMaterial(); t.mat.userData.u.tData.value = dataTex(m.b); t.mat.userData.u.tileId.value = t.id;
    t.far = new THREE.Mesh(geom(m.far, true), t.mat); t.far.castShadow = t.far.receiveShadow = true; t.far.userData.t = t; t.grp.add(t.far); t.top = Math.max(...m.b.map(b => b[8] + b[19])) / 10;
  }
  if (m.trees) {
    const n = m.trees.length / 4, im = new THREE.InstancedMesh(farTree, farTreeMat, n), M = new THREE.Matrix4(), c = new THREE.Color();
    for (let i = 0; i < n; i++) { const x = m.trees[i * 4] / 10, y = m.trees[i * 4 + 1] / 10, h = m.trees[i * 4 + 2] / 10, ty = m.trees[i * 4 + 3]; treeM(M, x, hLocal(m.h, x, y), -y, h, ty); im.setMatrixAt(i, M); im.setColorAt(i, treeC(c, x, y, ty)); }
    im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); im.frustumCulled = true; t.treem = im; t.grp.add(im);
  }
  t.painting = 1; wOf(m.k).postMessage({ t: 'paint', k: m.k, size: m.core && !(first && first.hold) ? 256 : 128 });
  shadowDirty = true; progress();
}
const hLocal = (h, x, y) => { const a = clamp(x / 8, 0, 63.999), b = clamp(y / 8, 0, 63.999), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * N + i; return h[k] * (1 - u) * (1 - v) + h[k + 1] * u * (1 - v) + h[k + N] * (1 - u) * v + h[k + N + 1] * u * v; };
const tileAt = (x, y) => tiles.get(Math.floor(x / TS) + '_' + Math.floor(y / TS));
const height = (x, y) => { const t = tileAt(x, y); return t ? hLocal(t.h, x - t.x0, y - t.y0) : 0; };
let west = null; // the High Line and the rail yard
const isSolid = (x, y) => { const t = tileAt(x, y); if (!t || !t.solid) return false; return t.solid[Math.floor(y - t.y0) * TS + Math.floor(x - t.x0)] === 1; };
// Height of whatever is on top of the map at a point (1 m grid, only for the detailed tiles), and what a pair of feet at height z would stand on or bump into.
const roofAt = (x, y) => { const d = west ? west.deckAt(x, y) : 0; if (d) return d; const t = tileAt(x, y); return t && t.roof ? t.roof[Math.floor(y - t.y0) * TS + Math.floor(x - t.x0)] * .05 : 0; };
const floorAt = (x, y, z) => { const g = height(x, y), r = roofAt(x, y); return r > g + .7 && r <= z + .7 ? r : g; };
const wallAt = (x, y, z) => { const g = height(x, y), r = roofAt(x, y); if (r > g && r <= z + .7) return false; return z < g + 2.2 ? isSolid(x, y) : r > z + .7; };

let queue = [];
function pump() { while (queue.length && inflight() < nW * 2) { queue.sort((a, b) => dist2(a) - dist2(b)); const q = queue.shift(); started++; wOf(q.id).postMessage(q); } }
let started = 0; const inflight = () => started - blocksDone;
const dist2 = q => (q.cx - (first ? first.x : rig.x)) ** 2 + (q.cy - (first ? first.y : rig.y)) ** 2;
// A link to one building loads that corner of the city first. arrived() is done once every block within R metres of a point is in.
let first = null, blocks = [], waits = []; const inBlocks = new Set();
const landed = id => { inBlocks.add(id); waits = waits.filter(w => !w()); };
const inReach = (q, x, y, R) => Math.hypot(Math.max(0, Math.abs(q.cx - x) - TS * 1.5), Math.max(0, Math.abs(q.cy - y) - TS * 1.5)) < R;
const arrived = (x, y, R) => new Promise(res => { const ok = () => { const y1 = blocks.length && blocks.every(q => inBlocks.has(q.id) || !inReach(q, x, y, R)); if (y1) res(); return y1; }; if (!ok()) waits.push(ok); });

/* ---------- merged primitive helper ---------- */
function merge(list) {
  const P = [], M = [], C = [], I = [], E = []; let n = 0; const c = new THREE.Color();
  for (const [g, col, lamp = 0] of list) {
    const p = g.attributes.position, q = g.attributes.normal; c.set(col);
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); M.push(q.getX(i), q.getY(i), q.getZ(i)); C.push(c.r, c.g, c.b); E.push(lamp); }
    if (g.index) for (const i of g.index.array) I.push(i + n); else for (let i = 0; i < p.count; i++) I.push(i + n); n += p.count;
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(M, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); o.setAttribute('lamp', new THREE.Float32BufferAttribute(E, 1)); o.setIndex(I); return o;
}
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
const cyl = (r, R, h, x = 0, y = 0, z = 0, s = 8) => new THREE.CylinderGeometry(r, R, h, s).translate(x, y + h / 2, z);
const sph = (r, x, y, z, s = 8) => new THREE.SphereGeometry(r, s, s * .7 | 0).translate(x, y, z);

/* ---------- trees ---------- */
function blob(r, d, x, y, z, sq) { const g = new THREE.IcosahedronGeometry(r, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), k = 1 + .16 * Math.sin(a * 23 + b * 17) * Math.cos(c * 19 + b * 11); p.setXYZ(i, a * k + x, b * k * sq + y, c * k + z); }
  const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3(p.getX(i) - x * .3, p.getY(i) - .58, p.getZ(i) - z * .3).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; }
const farTree = merge([[cyl(.012, .019, .4, 0, 0, 0, 4), 0x5a4632], [blob(.3, 1, 0, .66, 0, 1.05), 0x728c50]]);
const tinyTree = merge([[new THREE.CylinderGeometry(.014, .02, .4, 3, 1, true).translate(0, .2, 0), 0x5a4632], [blob(.32, 0, 0, .66, 0, 1.05), 0x728c50]]); // a few pixels tall past 800 m: a quarter of the triangles
const nearTree = merge([[cyl(.010, .019, .5, 0, 0, 0, 7), 0x5b4a3a], [cyl(.004, .009, .3, 0, 0, 0, 5).rotateZ(.6).translate(0, .36, 0), 0x5b4a3a], [cyl(.004, .009, .3, 0, 0, 0, 5).rotateZ(-.55).rotateY(1).translate(0, .33, 0), 0x5b4a3a],
  [blob(.2, 2, 0, .8, 0, .95), 0x86a55c], [blob(.19, 2, .15, .62, .05, .9), 0x7d9c55], [blob(.19, 2, -.14, .64, .08, .9), 0x82a158], [blob(.18, 2, .02, .6, -.16, .9), 0x779650], [blob(.15, 2, -.05, .5, .14, .85), 0x74914d]]);
const farTreeMat = treeMaterial(true, fancy), nearTreeMat = treeMaterial(false);
const eu = new THREE.Euler(), qt = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
function treeM(M, x, y, z, h, ty) { eu.set(0, (x * 7.13 + z * 3.7) % 6.283, 0); qt.setFromEuler(eu); const w = ty === 1 ? h * .55 : ty === 2 ? h * 1.4 : Math.min(h * 1.25, 9 + h * .5) * (1 + .3 * Math.abs(Math.sin(x * 9.1 + z))); M.compose(v1.set(x, y - .1, z), qt, v2.set(w, h, w)); }
function treeC(c, x, y, ty) { const r = Math.abs(Math.sin(x * 12.9 + y * 78.2) * 43758.5) % 1; return ty === 1 ? c.setRGB(.50, .68, .58) : ty === 2 ? (r < .4 ? c.setRGB(1.5, 1.02, 1.35) : c.setRGB(1.05, 1.05, .9)) : c.setRGB(.72 + r * .34, .72 + r * .2, .66 + r * .26); }

/* ---------- things near the camera (pools) ---------- */
const M0 = new THREE.Matrix4(), M1 = new THREE.Matrix4(), cc = new THREE.Color(), vcMat = propMaterial({ vertexColors: true, roughness: .7, metalness: .15 }, 1);
const pool = (g, mat, n, cast = true) => { const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m; };
const G = 0x2c3a33, FURN = [
  [merge([[cyl(.13, .16, .55), 0x1d1f22], [sph(.14, 0, .58, 0), 0xb9bcbf], [cyl(.06, .06, .5, 0, 0, 0).rotateX(Math.PI / 2).translate(0, .4, -.25), 0xb9bcbf]]), 900],
  [merge([[box(1.8, .06, .42, 0, .42), 0x6b4d33], [box(1.8, .38, .05, 0, .5, -.22), 0x6b4d33], [box(.06, .44, .4, -.8), 0x26282a], [box(.06, .44, .4, .8), 0x26282a]]), 900],
  [merge([[cyl(.07, .13, 7.8), 0x8b9094], [cyl(.045, .05, 2.4, 0, 0, 0, 6).rotateZ(-1.35).translate(0, 7.6, 0), 0x8b9094], [box(.7, .1, .28, 2.5, 8.05), 0xffe2b0, 1]]), 500],
  [merge([[cyl(.09, .12, 5.6), 0x3a4a3e], [box(3.6, .1, .1, 1.8, 5.35), 0x3a4a3e], [box(.36, 1.05, .32, 3.4, 4.45), 0xd9a520], [sph(.11, 3.4, 5.28, .16), 0x7a1410], [sph(.11, 3.4, 4.97, .16), 0x7a5a10], [sph(.11, 3.4, 4.66, .16), 0x27e07a, 1], [box(.36, 1.05, .32, .3, 3), 0xd9a520], [box(.3, .3, .2, -.2, 2.3), 0x222]]), 400],
  [merge([[box(1.4, .08, 4.2, 0, 2.5), 0x55585c], [box(.05, 2.1, 3.9, -.6, .3), 0x9fb8c2], [box(.08, 2.5, .08, -.6, 0, -2), 0x55585c], [box(.08, 2.5, .08, -.6, 0, 2), 0x55585c], [box(1.2, 2.2, .1, 0, .2, 2.05), 0x3a6ea5], [box(.4, .06, 2.6, -.3, .5), 0x777]]), 80],
  [merge([0, 1, 2, 3, 4, 5, 6, 7, 8].flatMap(i => [[box(.24, .75, .3, -4 + i, 0, .5), 0xb8bcc0], [box(.06, .5, 1.5, -4 + i, .28, -.35), 0x1656a6], [new THREE.TorusGeometry(.3, .035, 5, 12).rotateY(Math.PI / 2).translate(-4 + i, .33, -1), 0x1b1c1e], [new THREE.TorusGeometry(.3, .035, 5, 12).rotateY(Math.PI / 2).translate(-4 + i, .33, .1), 0x1b1c1e], [box(.5, .05, .05, -4 + i, .95, .05), 0x1b1c1e]]).concat([[box(.6, 2, .3, 5.2, 0, .5), 0x1656a6]])), 90],
  [merge([[cyl(.32, .26, .95), G], [cyl(.34, .34, .06, 0, .95), 0x1b1c1e]]), 400],
  [merge([[box(.55, 1.05, .5, 0, .15), 0x1f3f7f], [cyl(.275, .275, .5, 0, 0, 0, 12).rotateX(Math.PI / 2).translate(0, 1.2, -.25), 0x1f3f7f], [box(.5, .2, .45), 0x1a2a50]]), 200],
  [merge([[cyl(.035, .035, 2.9), 0x9a9fa3], [box(.06, .75, .45, 0, 2.1, .2), 0x1d5fa8]]), 200],
  [merge([[cyl(.04, .09, 10), 0xc9ccce], [box(1.6, 1, .03, .85, 8.8), 0xb23a3a], [box(.65, .5, .04, .4, 9.3), 0x2c4a86]]), 120],
  [merge([[box(1.7, 1.5, 1.7), 0xa39d92], [box(1.3, .3, 1.3, 0, 1.5), 0xb1aba0], [cyl(.25, .42, 1.7, 0, 1.8), 0x4d6a5a], [sph(.24, 0, 3.7, 0), 0x4d6a5a]]), 120],
  [merge([[cyl(3, 3.2, .6, 0, 0, 0, 24), 0xa8a298], [cyl(.5, .9, 1.6, 0, .3, 0, 12), 0x8f8a80], [cyl(1.3, .4, .3, 0, 1.8, 0, 16), 0xa8a298]]), 30],
  [merge([[box(.3, 2.9, .9), 0x2f3338], [box(.32, 1.4, .8, 0, 1.3), 0x7fb4e0, .35]]), 60]
].map(([g, n]) => pool(g, vcMat, n));
// subway entrance: railings, stairwell, globes
const subGeo = merge([[box(1.9, .04, 4.6, 0, .02), 0x17181a], [box(.06, 1.1, 4.6, -.95), G], [box(.06, 1.1, 4.6, .95), G], [box(1.9, 1.1, .06, 0, 0, -2.3), G], [box(1.9, .55, .08, 0, 2.05, 2.25), 0x111214], [box(1.9, .07, .1, 0, 2.52, 2.25), 0xf2f2f2], [box(.07, 2.1, .07, -.92, 0, 2.25), G], [box(.07, 2.1, .07, .92, 0, 2.25), G], [cyl(.05, .06, 2.6, -1.1, 0, 2.3), G], [cyl(.05, .06, 2.6, 1.1, 0, 2.3), G], [sph(.2, -1.1, 2.75, 2.3, 10), 0x2f9a5b, .8], [sph(.2, 1.1, 2.75, 2.3, 10), 0x2f9a5b, .8]]);
const subPool = pool(subGeo, vcMat, 120);
west = makeWest({ scene, merge, box, cyl, blob, vcMat, leafMat: nearTreeMat, height, touch });
let life = null; // parked cars, sheds, leafy trees
const detail = makeDetails({ pool, merge, box, cyl, sph, mat: vcMat, touch, height, forTiles });

/* ---------- storefronts ---------- */
const AC = 4, AR = touch ? 32 : 64, SLOTS = AC * AR, atlasC = document.createElement('canvas'); atlasC.width = 2048; atlasC.height = AR * 64;
const ax = atlasC.getContext('2d'); ax.fillStyle = '#000'; ax.fillRect(0, 0, 2048, atlasC.height);
const atlas = new THREE.CanvasTexture(atlasC); atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.anisotropy = 8;
const SN = touch ? 500 : 1100, sg = new THREE.BoxGeometry(1, 3.85, .22).translate(0, 1.925, .06), storeMat = storeMaterial(atlas, AC, AR), stores = new THREE.InstancedMesh(sg, storeMat, SN);
stores.count = 0; stores.frustumCulled = false; stores.castShadow = false; stores.receiveShadow = true; scene.add(stores);
const iA = new THREE.InstancedBufferAttribute(new Float32Array(SN * 4), 4), iC = new THREE.InstancedBufferAttribute(new Float32Array(SN * 3), 3); sg.setAttribute('iA', iA); sg.setAttribute('iC', iC);
const awG = new THREE.BufferGeometry(); awG.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 2.98, .17, .5, 2.98, .17, .5, 2.55, 1.25, -.5, 2.55, 1.25, -.5, 2.3, 1.25, .5, 2.3, 1.25], 3)); awG.setIndex([0, 3, 2, 0, 2, 1, 3, 4, 5, 3, 5, 2]); awG.computeVertexNormals();
const awn = pool(awG, propMaterial({ side: THREE.DoubleSide, roughness: .9 }, 2), SN); awn.setColorAt(0, cc.set(0xffffff));
const mqG = (() => { const a = new THREE.BoxGeometry(1, 1.7, 3).translate(0, 4.75, 1.55), b = new THREE.BoxGeometry(.5, 8, 1.7).translate(0, 10.2, 1.05), o = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) o.setAttribute(k, new THREE.Float32BufferAttribute([...a.attributes[k].array, ...b.attributes[k].array], a.attributes[k].itemSize)); o.setAttribute('aS', new THREE.Float32BufferAttribute(Array.from({ length: 96 }, (_, i) => i >= 48 && i % 2 === 0 ? 1 : 0), 2)); o.setIndex([...a.index.array, ...[...b.index.array].map(i => i + 24)]); return o; })();
const MN = 48, mqA = new THREE.InstancedBufferAttribute(new Float32Array(MN * 4), 4), mqC = new THREE.InstancedBufferAttribute(new Float32Array(MN * 3), 3); mqG.setAttribute('iA', mqA); mqG.setAttribute('iC', mqC);
const marq = pool(mqG, marqueeMaterial(atlas, AC, AR), MN, false);
// the big chains' own logos: over the window, and on a sign that hangs out over the sidewalk
const bladeG = round => { const S = .5, face = round ? new THREE.CylinderGeometry(S, S, .1, 32).rotateZ(Math.PI / 2) : new THREE.BoxGeometry(.1, 1, 1), q = merge([[face, 0xffffff], [box(.04, .05, 1.2, 0, S + .06, -.2), 0xffffff], [box(.03, .12, .03, 0, S - .02, -.25), 0xffffff], [box(.03, .12, .03, 0, S - .02, .25), 0xffffff], [box(.1, .24, .05, 0, S - .06, -.72), 0xffffff]]), n = face.attributes.position.count; q.setAttribute('aS', new THREE.Float32BufferAttribute(Array.from({ length: q.attributes.position.count }, (_, i) => i < n ? 1 : 0), 1)); return q; };
const BN = touch ? 90 : 260, bladeMat = bladeMaterial(), blades = [0, 1].map(k => { const g = bladeG(k); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(BN), 1)); return pool(g, bladeMat, BN); });
const logoOf = new Map(); let brands = [];
async function loadLogos() {
  const j = await J('logos.json'), im = await createImageBitmap(await (await fetch('data/logos.webp')).blob(), { imageOrientation: 'flipY', ...(touch ? { resizeWidth: j.size[0] / 2, resizeHeight: j.size[1] / 2, resizeQuality: 'high' } : {}) });
  const t = new THREE.Texture(im); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; LOGO.sheet.value = t; LOGO.size.value.set(j.size[0], j.size[1], j.top);
  brands = j.brands.map(b => [parseInt(b[1], 16), b[2], b[3]]); j.brands.forEach((b, i) => b[0].forEach(n => logoOf.set(n, i))); lastPool = null;
}
const HOUSE = /^(palace|minskoff|majestic|stephen sondheim|gershwin|winter garden|shubert|todd haimes|imperial|marquis|new victory|lyric|nederlander|new amsterdam|(ethel )?barrymore|bernard b\. jacobs|booth|broadhurst|lena horne|gerald schoenfeld|(helen )?hayes|(john )?golden|longacre|lunt-fontanne|music box|richard rodgers|samuel (j\. )?friedman|st\. james|ambassador|eugene o.neill|walter kerr|broadway|august wilson|al hirschfeld|neil simon|james earl jones|hudson|belasco|lyceum|circle in the square|apollo) theat(er|re)$/i;
const PAL = { unnamed: [0x3a3d42, 0x5a5f66, 0x77736a, 0x2e3338, 0x8a8478], vacant: [0x4a4a4a, 0x5c5b57], food: [0x8f1f1f, 0x1f3a2c, 0x23252b, 0xc96a1e, 0x7a1430, 0xe8dcc0], cafe: [0x3b2a20, 0xe9e2d2, 0x20443a, 0x1c1c1e], bar: [0x1a1a1c, 0x1c3a2a, 0x3a1620, 0x2a2440], grocery: [0xd8a11d, 0x1f7a3a, 0xb9261e, 0xe7e2d5], clothing: [0x151515, 0xf0eee8, 0x2a2a2e, 0xcdbfa8], beauty: [0xe7c3c9, 0x232025, 0xf1ede7, 0x7b4a68], pharmacy: [0xc02530, 0x1d4fa0, 0xf2f2f2], bank: [0x1a4f9c, 0x0f3d78, 0x7a1b22, 0x1d6b3f], laundry: [0x2a7fb8, 0xf0f0ee, 0x2f9c95], electronics: [0x1f1f24, 0x234f9f, 0xc52a2a], home: [0x3a4a3a, 0xe5dfd2, 0x2b2b2e], culture: [0x9c1f2a, 0x1b1b20], hotel: [0x1c2230, 0x4a3420], fitness: [0x111113, 0xd13a1f, 0x20232b], gallery: [0xf4f3ef], shop: [0x24516b, 0x1e1e20, 0xc6552c, 0xefe9dc], school: [0x20407a], worship: [0x3c2f28], health: [0x1f6f8f, 0xeef2f2], civic: [0x20355c], sweets: [0xf0c7cf, 0x5a3220, 0xf4eadb] };
const BR = [[/^starbucks/i, 0x00623b], [/^cvs/i, 0xcc1f2d], [/^duane reade|^walgreens/i, 0x1a3f8c], [/^chase\b/i, 0x1660ad], [/^citi(bank)?\b/i, 0x0a4a9c], [/^td bank/i, 0x2f8a1f], [/^bank of america/i, 0xb21f33], [/^wells fargo/i, 0xb31b1b], [/^capital one/i, 0x123a5c], [/^mcdonald/i, 0xc4161c], [/^dunkin/i, 0xe0592a], [/^7-eleven/i, 0x147a4b], [/^target/i, 0xcc0a1c], [/^whole foods/i, 0x0b5a3c], [/^trader joe/i, 0xb01f24], [/^t-mobile/i, 0xd6106e], [/^verizon/i, 0x151515], [/^at&?t/i, 0x1682b8], [/^chipotle/i, 0x5a2316], [/^subway$/i, 0x0c7a41], [/^shake shack/i, 0x222a24], [/^sweetgreen/i, 0x1c4a30], [/^apple/i, 0xf2f2f2], [/^macy/i, 0xc4121f], [/^ups store|^the ups/i, 0x4a2c17], [/^fedex/i, 0x4b2486], [/^popeyes/i, 0xe8641b], [/^wendy/i, 0xc71f2d], [/^burger king/i, 0x9c2a14], [/^pret/i, 0x7a1430], [/^luckin/i, 0x1b3a9c], [/^planet fitness/i, 0x5a2a86], [/^wingstop/i, 0x0b5a35], [/^insomnia cookies/i, 0x55308d], [/^edible/i, 0xc4122f], [/^orangetheory/i, 0xf26a21], [/^gong cha/i, 0xa81e2d], [/^lenscrafters/i, 0x0a4f9e], [/^joe & the juice/i, 0xf1b9c6], [/^(the )?vitamin shoppe/i, 0x0a3f8f], [/^best buy/i, 0x0b3fa0], [/^sephora/i, 0x111111]];
const TRADE = { food: 1, cafe: 1, bar: 1, sweets: 1, clothing: 2, bank: 3, health: 3, fitness: 3, gallery: 3, beauty: 3, unnamed: 3, laundry: 4 }; // what the shop window shows: 0 shelves, 1 tables, 2 racks, 3 a counter, 4 washers
const NOFRONT = new Set(['school', 'worship', 'civic', 'hotel', 'culture']);
const hs = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const slotW = new Float32Array(SLOTS), slotOf = new Map(), slotKey = new Array(SLOTS).fill(null); let slotTick = new Uint32Array(SLOTS), tick = 1;
function drawSlot(i, name, gen) {
  const x = (i % AC) * 512, y = Math.floor(i / AC) * 64; ax.save(); ax.beginPath(); ax.rect(x, y, 512, 64); ax.clip(); ax.fillStyle = '#000'; ax.fillRect(x, y, 512, 64);
  const h = hs(name), f = ['700 {}px Helvetica,Arial,sans-serif', '700 {}px Georgia,serif', '800 {}px "Arial Narrow",Arial,sans-serif', '600 {}px "Trebuchet MS",sans-serif', 'italic 700 {}px Georgia,serif'][h % 5];
  let s = 46; ax.font = f.replace('{}', s); let w = ax.measureText(name).width; const lim = Math.min(496, gen * 64 * .96); if (w > lim) { s = Math.max(15, s * lim / w); ax.font = f.replace('{}', s); }
  ax.fillStyle = '#fff'; ax.textAlign = 'center'; ax.textBaseline = 'middle'; const tt = h % 3 ? name : name.toUpperCase().length * s * .62 < lim ? name.toUpperCase() : name; ax.fillText(tt, x + 256, y + 34, lim); slotW[i] = Math.min(lim, ax.measureText(tt).width) / 512; ax.restore();
}
let nearStores = [];
function refreshStores(px, py, R) {
  const L = []; forTiles(px, py, R, t => { if (!t.s) return; t.s.forEach((s, i) => { const x = t.x0 + s[2] / 10, y = t.y0 + s[3] / 10, d = Math.hypot(x - px, y - py); if (d < R && s[5]) L.push([d, s, x, y, t, i]); }); });
  L.sort((a, b) => a[0] - b[0]); L.length = Math.min(L.length, SN); nearStores = L; tick++; let dirty = false, na = 0;
  L.forEach((l, n) => { if (n < SLOTS - 8) { const s = slotOf.get(l[4].k + l[5]); if (s !== undefined) slotTick[s] = tick; } });
  let free = 0, nq = 0; const MQ = [], BL = []; for (const b of blades) b.count = 0;
  L.forEach(([d, s, x, y, t, i], n) => {
    const nm = s[0], cat = index.cats[s[1]], lg = logoOf.get(nm), a = s[4] / 1000, w = s[5] / 10, nx = Math.cos(a), ny = Math.sin(a), key = t.k + i, h = hs(nm || key), vac = cat === 'vacant'; let slot = slotOf.get(key);
    if (nm && lg === undefined && slot === undefined && n < SLOTS - 8 && d < 150) { while (free < SLOTS && slotTick[free] === tick) free++; if (free < SLOTS) { slot = free; if (slotKey[slot]) slotOf.delete(slotKey[slot]); slotKey[slot] = key; slotOf.set(key, slot); slotTick[slot] = tick; drawSlot(slot, nm, (w - .24) / .68); dirty = true; } }
    let col = lg === undefined ? null : brands[lg][0]; if (col === null) for (const [r, c] of BR) if (r.test(nm)) { col = c; break; } if (col === null) { const p = PAL[cat]; col = p[h % p.length]; } cc.set(col);
    const gy = height(x + nx * .7, y + ny * .7); eu.set(0, Math.atan2(nx, -ny), 0); qt.setFromEuler(eu); const zf = (h >> 6 & 7) * .009; M0.compose(v1.set(x + nx * zf, gy - .02, -y - ny * zf), qt, v2.set(w, 1, 1)); stores.setMatrixAt(n, M0);
    const nf = NOFRONT.has(cat); iA.setXYZW(n, lg !== undefined ? -100 - lg : !nm || slot === undefined || slotTick[slot] !== tick ? -1 : slot, w, nf ? 1 : vac ? .3 : 0, (h >> 8 & 255) / 256 + (TRADE[cat] || 0)); iC.setXYZ(n, cc.r, cc.g, cc.b);
    if (lg !== undefined && brands[lg][1] >= 0 && !nf && d < 260) { const k = brands[lg][2], m = blades[k], o = (h & 1 ? 1 : -1) * Math.max(0, w / 2 - .3), at = [x - ny * o, y + nx * o]; if (m.count < BN && !isSolid(x + nx * 1.4, y + ny * 1.4) && !BL.some(q => q[2] === lg && Math.hypot(q[0] - x, q[1] - y) < 9)) { BL.push([x, y, lg]); M1.compose(v1.set(at[0] + nx * .84, gy + 3.34, -at[1] - ny * .84), qt, v2.set(1, 1, 1)); m.setMatrixAt(m.count, M1); m.geometry.attributes.iB.setX(m.count++, brands[lg][1]); } }
    if (!nf && !vac && lg === undefined && (h >> 4) % 10 < (cat === 'food' || cat === 'grocery' ? 5 : 2) && na < SN) { awn.setMatrixAt(na, M0); awn.setColorAt(na, cc); na++; }
    if (nq < MN && HOUSE.test(nm) && cat !== 'bar' && !MQ.some(q => Math.hypot(q[0] - x, q[1] - y) < 26 && Math.cos(q[2] - a) > .5)) { MQ.push([x, y, a]); M0.compose(v1.set(x, gy, -y), qt, v2.set(1, 1, 1)); marq.setMatrixAt(nq, M0); mqA.setXYZW(nq, iA.getX(n), clamp(w, 7, 11), slot === undefined ? .5 : slotW[slot], 0); mqC.setXYZ(nq++, cc.r, cc.g, cc.b); }
  });
  for (const b of blades) { b.visible = b.count > 0; b.instanceMatrix.needsUpdate = b.geometry.attributes.iB.needsUpdate = true; } stores.count = L.length; awn.count = na; marq.count = nq; marq.instanceMatrix.needsUpdate = mqA.needsUpdate = mqC.needsUpdate = true; stores.instanceMatrix.needsUpdate = iA.needsUpdate = iC.needsUpdate = awn.instanceMatrix.needsUpdate = true; if (awn.instanceColor) awn.instanceColor.needsUpdate = true; if (dirty) atlas.needsUpdate = true;
}
function forTiles(px, py, R, f) { for (let i = Math.floor((px - R) / TS); i <= Math.floor((px + R) / TS); i++) for (let j = Math.floor((py - R) / TS); j <= Math.floor((py + R) / TS); j++) { const t = tiles.get(i + '_' + j); if (t) f(t); } }
function refreshPools(px, py, low) {
  life.refresh(px, py, low);
  const n = new Array(FURN.length).fill(0), Q = low ? 230 : 0;
  if (low) forTiles(px, py, Q, t => { const a = t.furn; if (!a) return; for (let i = 0; i < a.length; i += 4) { const k = a[i], x = t.x0 + a[i + 1] / 10, y = t.y0 + a[i + 2] / 10; if (Math.abs(x - px) > Q || Math.abs(y - py) > Q || n[k] >= FURN[k].instanceMatrix.count) continue; eu.set(0, a[i + 3] / 100, 0); qt.setFromEuler(eu); M0.compose(v1.set(x, height(x, y), -y), qt, v2.set(1, 1, 1)); FURN[k].setMatrixAt(n[k]++, M0); } });
  FURN.forEach((f, i) => { f.count = n[i]; f.instanceMatrix.needsUpdate = true; });
  let s = 0; if (low) for (const q of subway) if (q[5] === 0 && Math.abs(q[2] - px) < 400 && Math.abs(q[3] - py) < 400 && s < 120) { eu.set(0, q[4] + Math.PI / 2, 0); qt.setFromEuler(eu); M0.compose(v1.set(q[2], height(q[2], q[3]), -q[3]), qt, v2.set(1, 1, 1)); subPool.setMatrixAt(s++, M0); }
  subPool.count = s; subPool.instanceMatrix.needsUpdate = true; detail(px, py, low);
}

/* ---------- bridges, viaducts, the High Line ---------- */
function buildBridges(list, big) {
  const P = [], C = [], I = []; let n = 0; const c = new THREE.Color();
  const quad = (a, b, d, e, col) => { c.set(col); for (const v of [a, b, d, e]) { P.push(...v); C.push(c.r, c.g, c.b); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; };
  const beam = (a, b, r, col) => { const d = v1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = Math.abs(d.y) > .9 ? v2.set(1, 0, 0) : v2.set(0, 1, 0), s = new THREE.Vector3().crossVectors(d, u).normalize().multiplyScalar(r), t = new THREE.Vector3().crossVectors(d, s).normalize().multiplyScalar(r), q = (o, i, j) => [o[0] + s.x * i + t.x * j, o[1] + s.y * i + t.y * j, o[2] + s.z * i + t.z * j]; for (const [i, j, k, l] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) quad(q(a, i, j), q(b, i, j), q(b, k, l), q(a, k, l), col); };
  // the deck between two bridge towers hangs from cables: no columns there
  const hung = (x, y) => big.some(b => { const dx = b.b[0] - b.a[0], dy = b.b[1] - b.a[1], L = dx * dx + dy * dy, u = ((x - b.a[0]) * dx + (y - b.a[1]) * dy) / L; return u > -.01 && u < 1.01 && Math.abs((x - b.a[0]) * dy - (y - b.a[1]) * dx) / Math.sqrt(L) < (b.w || 13) + 14; });
  for (const b of list) {
    const ty = b[0], w = b[1] / 20, hl = /High Line/.test(b[2]), top = ty === 2 ? 0x5d5a55 : ty === 1 ? (hl ? 0x9d978a : 0xa39d92) : 0x505154, side = ty === 2 ? 0x4c5a50 : 0x8a867d, V = []; for (let i = 3; i < b.length; i += 3) V.push([b[i] / 10, b[i + 1] / 10, b[i + 2] / 10]);
    let pl, pr, since = 9;
    V.forEach((v, i) => {
      const a = V[Math.max(0, i - 1)], d = V[Math.min(V.length - 1, i + 1)], dx = d[0] - a[0], dy = d[1] - a[1], L = Math.hypot(dx, dy) || 1, ox = -dy / L * w, oy = dx / L * w, l = [v[0] + ox, v[2] + .12, -(v[1] + oy)], r = [v[0] - ox, v[2] + .12, -(v[1] - oy)], dn = (q, h) => [q[0], q[1] + h, q[2]];
      if (i) { quad(pr, r, l, pl, top); quad(dn(pl, .9), dn(l, .9), dn(l, -1), dn(pl, -1), side); quad(dn(pr, -1), dn(r, -1), dn(r, .9), dn(pr, .9), side); quad(dn(pl, -1), dn(l, -1), dn(r, -1), dn(pr, -1), 0x5a5751); }
      const g = height(v[0], v[1]); since++; if (ty !== 1 && !hung(v[0], v[1]) && v[2] - g > 4 && v[2] - g < 45 && since > 3 && tileAt(v[0], v[1]) && g > 1) { since = 0; for (const s of [-.75, .75]) beam([v[0] + ox * s, g - 1, -(v[1] + oy * s)], [v[0] + ox * s, v[2] - .8, -(v[1] + oy * s)], ty === 2 ? .35 : .6, ty === 2 ? 0x55645a : 0x9b968c); }
      pl = l; pr = r;
    });
  }
  for (const b of big) {
    const [ax_, ay] = b.a, [bx_, by] = b.b, L = Math.hypot(bx_ - ax_, by - ay), ux = (bx_ - ax_) / L, uy = (by - ay) / L, px = -uy, py = ux, D = b.deck, W = b.w;
    const at = (s, o, y) => [ax_ + ux * s + px * o, y, -(ay + uy * s + py * o)];
    for (const s of [0, L]) {
      if (b.kind === 'stone') { for (const o of [-W, 0, W]) for (const k of [-3, 3]) beam(at(s + k, o, -3), at(s + k, o, b.h - 6), o ? 3 : 2.4, b.col); beam(at(s, -W - 3, b.h - 5), at(s, W + 3, b.h - 5), 5, b.col); beam(at(s, -W - 3, D - 5), at(s, W + 3, D - 5), 3.5, b.col); for (const o of [-W, 0, W]) beam(at(s, o, -3), at(s, o, 6), 6, b.col); }
      else { for (const o of [-W, W]) for (const k of [-5, 5]) beam(at(s + k, o, -3), at(s + k * .5, o, b.h), 1.5, b.col); for (let y = D + 12; y < b.h; y += 16) { beam(at(s, -W, y), at(s, W, y), 1.2, b.col); beam(at(s, -W, y), at(s, W, Math.min(b.h, y + 16)), .6, b.col); beam(at(s, W, y), at(s, -W, Math.min(b.h, y + 16)), .6, b.col); } beam(at(s, -W - 1, b.h), at(s, W + 1, b.h), 2, b.col); for (const o of [-W, W]) beam(at(s, o, -4), at(s, o, 5), 7, 0x8d877c); }
    }
    const f = s => { if (s < 0) { const t = -s / b.side; return b.h + (D + 1 - b.h) * (t * (2 - t) * .55 + t * .45); } if (s > L) { const t = (s - L) / b.side; return b.h + (D + 1 - b.h) * (t * (2 - t) * .55 + t * .45); } const t = s / L * 2 - 1; return D + 4 + (b.h - D - 4) * t * t; };
    for (const o of b.cables) { let p = null; for (let s = -b.side; s <= L + b.side; s += 12) { const q = at(s, o, f(s)); if (b.kind === 'truss') { if (Math.abs(s % 24) < 12) beam(q, at(s, o, D), .7, b.col); } else if (f(s) - D > 2) beam(q, at(s, o, D), .09, 0x6d747a); if (p) beam(p, q, b.kind === 'truss' ? .9 : .38, b.kind === 'truss' ? b.col : 0x5c6469); p = q; } }
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); o.setIndex(I); o.computeVertexNormals();
  const m = new THREE.Mesh(o, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; scene.add(m); return m;
}

/* ---------- streets: names, traffic, cruising ---------- */
const segG = new Map(), vtx = new Map(); let W_ = [];
function indexStreets() {
  for (const n in streets) for (const l of streets[n]) for (let i = 0; i + 3 < l.length; i += 2) { const s = [n, l[i], l[i + 1], l[i + 2], l[i + 3]], k = Math.max(1, Math.ceil(Math.hypot(s[3] - s[1], s[4] - s[2]) / 90)), seen = new Set(); for (let q = 0; q <= k; q++) { const c = Math.floor(lerp(s[1], s[3], q / k) / 128) + '_' + Math.floor(lerp(s[2], s[4], q / k) / 128); if (!seen.has(c)) { seen.add(c); (segG.get(c) || segG.set(c, []).get(c)).push(s); } } }
  W_ = roads.map((r, id) => { const p = []; let x = 0, y = 0; for (let i = 3; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; p.push([x / 10, y / 10, x + '_' + y]); } return { ow: r[0], n: r[1], name: r[2], p, id }; });
  for (const w of W_) w.p.forEach((q, i) => (vtx.get(q[2]) || vtx.set(q[2], []).get(q[2])).push([w, i]));
}
function nearestStreets(x, y) {
  const best = new Map(), ci = Math.floor(x / 128), cj = Math.floor(y / 128);
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const s of segG.get(ci + i + '_' + (cj + j)) || []) { const dx = s[3] - s[1], dy = s[4] - s[2], t = clamp(((x - s[1]) * dx + (y - s[2]) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = Math.hypot(s[1] + dx * t - x, s[2] + dy * t - y), o = best.get(s[0]); if (!o || d < o[1]) best.set(s[0], [s[0], d, Math.atan2(dy, dx), s[1] + dx * t, s[2] + dy * t]); }
  return [...best.values()].sort((a, b) => a[1] - b[1]);
}
function follow(c, turn) { // advance to the next road piece; turn: -1 left, 1 right, 0 straight on
  const w = c.w, k = w.p[c.i], a = w.p[c.i - c.d], h = Math.atan2(k[1] - a[1], k[0] - a[0]), opt = [];
  for (const [v, i] of vtx.get(k[2]) || []) for (const d of [1, -1]) { if (d < 0 && v.ow) continue; const q = v.p[i + d]; if (!q) continue; let g = Math.atan2(q[1] - k[1], q[0] - k[0]) - h; g = Math.atan2(Math.sin(g), Math.cos(g)); if (Math.abs(g) > 2.6) continue; opt.push([v, i + d, d, g]); }
  if (!opt.length) return null;
  const want = -(turn || 0) * 1.57; opt.sort((x, y) => Math.abs(x[3] - want) - Math.abs(y[3] - want)); return opt[0];
}
const NC = touch ? 90 : 240, CAR = [], movers = makeMovers(scene, renderer, touch, NC * 3 + 460), fleet = makeCars(scene, movers, touch);
life = makeStreet({ scene, pool, merge, box, cyl, mat: vcMat, touch, height, isSolid, forTiles, treeM, treeC, fleet, SR: touch ? 120 : 260, streetAt: (x, y) => nearestStreets(x, y)[0] });
let traffic = true;
function carsStep(dt, px, py, low) {
  fleet.begin(cam); if (low) fleet.load(); if (!low || !W_.length || !fleet.ready) { CAR.length = 0; fleet.end(); return; } for (const c of life.near()) fleet.add(c, height); if (!traffic) { CAR.length = 0; fleet.end(); return; }
  if (CAR.length < NC) { if (!carsStep.c || Math.hypot(carsStep.c[0] - px, carsStep.c[1] - py) > 120) carsStep.c = [px, py, W_.filter(w => w.p.some(q => Math.abs(q[0] - px) < 380 && Math.abs(q[1] - py) < 380))]; const l = carsStep.c[2]; for (let k = 0; k < 6 && l.length; k++) { const w = l[Math.random() * l.length | 0], i = 1 + (Math.random() * (w.p.length - 1) | 0), d = w.ow || Math.random() < .5 ? 1 : -1, n = Math.max(1, w.ow ? w.n : w.n >> 1), c = { w, i: d > 0 ? i : i - 1, d, s: Math.random() * 9, ln: Math.random() * n | 0, spin: 0, turn: 0, brake: 0, ...fleet.pick(n, py) }; if (!c.w.p[c.i - c.d]) continue; const q = pos(c); if (CAR.some(o => o.x !== undefined && Math.hypot(o.x - q[0], o.y - q[1]) < (o.len + c.len) / 2 + 2.5)) continue; CAR.push(c); if (CAR.length >= NC) break; } }
  const st = rig.mode === 'street' && rig.eye - height(px, py) < 4;
  for (let k = CAR.length - 1; k >= 0; k--) {
    const c = CAR[k]; let go = 1; // brake for the viewer and for whatever is ahead in the lane
    if (c.x !== undefined) {
      const hx = Math.cos(c.h), hy = Math.sin(c.h), gap = (x, y, w) => { const a = (x - c.x) * hx + (y - c.y) * hy, b = Math.abs((x - c.x) * hy - (y - c.y) * hx); return a > 0 && b < w ? a : 99; };
      if (st && Math.abs(c.x - px) < 40 && Math.abs(c.y - py) < 40) go = clamp((gap(px, py, 1.9) - c.len / 2 - 2.2) / 6, 0, 1);
      for (const o of CAR) if (o !== c && o.x !== undefined && Math.abs(o.x - c.x) < 24 && Math.abs(o.y - c.y) < 24 && Math.cos(o.h - c.h) > .6) go = Math.min(go, clamp((gap(o.x, o.y, 1.5) - (c.len + o.len) / 2 - 1.2) / 5, 0, 1));
    }
    c.go = (c.go ?? 1) + (go - (c.go ?? 1)) * Math.min(1, dt * 5); c.brake += ((go < c.go - .02 || go < .25 ? 1 : 0) - c.brake) * Math.min(1, dt * 8); const ds = c.v * c.go * dt; c.s += ds; c.spin += ds; let q = pos(c), g = 0;
    while (c.s > q[3] && g++ < 5) { c.s -= q[3]; const nx = c.w.p[c.i + c.d]; if (nx) c.i += c.d; else { const o = follow(c, Math.random() < .12 ? (Math.random() < .5 ? -1 : 1) : 0); if (!o) { c.dead = 1; break; } c.w = o[0]; c.i = o[1]; c.d = o[2]; c.ln = Math.min(c.ln, Math.max(0, (c.w.ow ? c.w.n : c.w.n >> 1) - 1)); } q = pos(c); }
    if (c.dead || Math.abs(q[0] - px) > 430 || Math.abs(q[1] - py) > 430) { CAR.splice(k, 1); continue; }
    if (c.x === undefined) { c.x = q[0]; c.y = q[1]; c.h = q[2]; } const f = Math.min(1, dt * (c.len > 7 ? 4 : 7)), dh = Math.atan2(Math.sin(q[2] - c.h), Math.cos(q[2] - c.h)) * f; c.x += (q[0] - c.x) * f; c.y += (q[1] - c.y) * f; c.h += dh; if (ds > .001) c.turn += (clamp(dh / ds * 2.7, -.5, .5) - c.turn) * Math.min(1, dt * 6);
    if (st && Math.hypot(c.x - px, c.y - py) < c.len / 2 + (rig.cruise ? 2 : .6)) continue;
    fleet.add(c, height);
  }
  fleet.end();
}
function pos(c) { const a = c.w.p[c.i - c.d], b = c.w.p[c.i], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || .01, t = Math.min(1, c.s / L), n = c.w.ow ? Math.max(1, c.w.n) : Math.max(1, c.w.n >> 1), o = c.w.ow ? (c.ln - (n - 1) / 2) * 3.1 : (c.ln + .5) * 3.1; return [a[0] + dx * t + dy / L * o, a[1] + dy * t - dx / L * o, Math.atan2(dy, dx), L]; }

/* ---------- camera rig ---------- */
const HOME = { x: -1500, y: -5550, dist: 2800, yaw: 1.02, pitch: .092 }; // from over the Hudson, with the evening sun on the towers
const tallF = () => innerWidth < innerHeight ? 1.75 : 1; // a phone held upright sees a narrow slice: step back
HOME.dist *= tallF();
const rig = { mode: 'fly', ...HOME, gy: 0, vx: 0, vy: 0, tw: null, cruise: null, sx: 0, sy: 0, spitch: 0, eye: 0, bob: 0, z: 0, vz: 0, fly: false, air: false, sprint: false, map: touch }; // map: the drag-to-move map. Everywhere else the view follows the mouse
const dirOf = (y, p, o) => o.set(Math.sin(y) * Math.cos(p), -Math.sin(p), -Math.cos(y) * Math.cos(p));
const tmp = new THREE.Vector3(), ray = new THREE.Raycaster(), nd = new THREE.Vector2();
function pick(mx, my) { nd.set(mx / innerWidth * 2 - 1, 1 - my / innerHeight * 2); cam.updateMatrixWorld(); ray.setFromCamera(nd, cam); return ray.ray; }
function toGround(mx, my, y0) { const r = pick(mx, my); let y = y0; for (let k = 0; k < 6; k++) { if (r.direction.y > -.004) return null; const t = (y - r.origin.y) / r.direction.y; if (t < 0 || t > 30000) return null; const x = r.origin.x + r.direction.x * t, z = r.origin.z + r.direction.z * t; if (y0 !== undefined && k === 0 && toGround.flat) return [x, -z]; y = height(x, -z); tmp.set(x, y, z); } return [tmp.x, -tmp.z]; }
function flat(mx, my, y) { const r = pick(mx, my); if (r.direction.y > -.02) return null; const t = (y - r.origin.y) / r.direction.y; if (t < 0 || t > 25000) return null; return [r.origin.x + r.direction.x * t, -(r.origin.z + r.direction.z * t)]; }
function tween(to, ms = 1800, done) { stopCruise(); const from = { x: rig.x, y: rig.y, dist: rig.dist, yaw: rig.yaw, pitch: rig.pitch }; to = { ...from, ...to }; to.yaw = from.yaw + Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw)); const far = Math.hypot(to.x - from.x, to.y - from.y); rig.tw = { from, to, t: 0, ms: calm ? 1 : Math.min(4200, ms + far * .25), hop: Math.min(4200, far * .75), done }; }
function setMode(m, keep) {
  rig.mode = m; document.body.dataset.mode = m; if (m !== 'street' || !rig.fly) { cam.fov = m === 'street' ? 68 : 50; cam.near = m === 'street' ? .2 : 1; } cam.updateProjectionMatrix(); lastPool = null; shadowDirty = true; setHour(hour);
  if (m === 'street') { document.activeElement && document.activeElement !== document.body && document.activeElement.blur(); if (!touch && !look && !locked()) setLook('soft'); } else if (!keep) freeMouse();
  hint(); walkText();
}
const above = () => Math.max(0, rig.z - height(rig.sx, rig.sy)), aloft = () => rig.mode !== 'street' || above() > 12;
function walkText() { const t = touch ? rig.mode === 'street' ? 'Map' : 'Walk the streets' : aloft() ? 'Walk the streets' : 'Back to the sky'; if ($('walk').textContent !== t) $('walk').textContent = t; }
// carry on flying from wherever the camera is
function toFlight() { place(); const c = cam.position; rig.sx = c.x; rig.sy = -c.z; rig.z = c.y - 1.72; rig.eye = c.y; rig.spitch = -Math.asin(clamp((c.y - rig.gy) / rig.dist, -1, 1)); rig.vx = rig.vy = rig.vz = rig.bob = 0; rig.fly = rig.air = true; rig.sprint = false; setMode('street'); }
// The view follows the mouse with no button held. A click captures the pointer so it can turn forever; until then, or if the page may not capture it, plain pointer movement does the same job.
let look = '', lockT = -1e4, canLock = null, asking = 0, freed = false; const edge = [0, 0], locked = () => document.pointerLockElement === $('gl'), gesture = () => !navigator.userActivation || navigator.userActivation.isActive;
function setLook(m) { look = m; if (m === 'lock' && !$('card').hidden) cardTip(); document.body.dataset.look = m; edge[0] = edge[1] = 0; soft.p = null; if (m === 'lock') hoverAt = null; hint(); }
function grabMouse() {
  if (touch || locked() || asking) return; const no = () => { if (!asking) return; asking = 0; if (canLock) { if (performance.now() - lockT < 1500) setTimeout(() => { if (rig.mode === 'street' && look === 'soft' && !freed) grabMouse(); }, 1300); return; } canLock = false; if (rig.mode === 'street') setLook('soft'); };
  asking = 1; grabMouse.no = no; if (!cv.requestPointerLock) return no(); try { const p = cv.requestPointerLock(); p && p.catch && p.catch(no); } catch { no(); }
}
function freeMouse() { if (locked()) document.exitPointerLock(); setLook(''); }
document.addEventListener('pointerlockerror', () => grabMouse.no && grabMouse.no());
document.addEventListener('pointerlockchange', () => { lockT = performance.now(); asking = 0; if (locked()) { canLock = true; freed = false; if (rig.mode === 'street' || rig.tw) setLook('lock'); else document.exitPointerLock(); } else if (look === 'lock') { freed = document.hasFocus(); setLook(rig.mode === 'street' ? 'soft' : ''); keys.clear(); } });
function cardTip() { if (!cardTip.told) { cardTip.told = 1; say('Press E to get a pointer and use the card.'); } }
function legend(on) { $('keys').hidden = !on; clearTimeout(legend.t); if (on) legend.t = setTimeout(() => legend(false), 14000); }
function hint() {
  const h = $('hint'); if (rig.mode !== 'street') h.textContent = rig.tw ? '' : touch ? 'Drag to move, pinch to zoom, two fingers to turn.' : 'Drag to move, scroll to zoom, right-drag to tilt. Double-click a street to drop in.';
  else if (touch) h.textContent = 'Left thumb moves, right thumb looks.';
  else if (!look) h.textContent = 'View held still. Press E to look around again.';
  else h.textContent = rig.fly ? 'Mouse to look, WASD to fly, Space up, Shift down, H for all controls.' : 'Mouse to look, WASD to walk, Space twice to fly, H for all controls.';
}
function freeSpot(x, y) { if (!isSolid(x, y) && tileAt(x, y)) { const s0 = nearestStreets(x, y)[0]; if (!s0 || s0[1] < 14 || s0[1] > 60) return [x, y]; } const s = nearestStreets(x, y); for (const q of s) if (!isSolid(q[3], q[4])) return [q[3], q[4], q[2]]; for (let r = 4; r < 200; r += 4) for (let a = 0; a < 6.28; a += .5) if (!isSolid(x + Math.cos(a) * r, y + Math.sin(a) * r)) return [x + Math.cos(a) * r, y + Math.sin(a) * r]; return [x, y]; }
function enterStreet(x, y, yaw, up) {
  const p = up || west.deckAt(x, y) ? [x, y] : freeSpot(x, y); let h = yaw ?? rig.yaw;
  const treeNear = (a, b) => { const t = tileAt(a, b), q = t && t.trees; if (q) for (let i = 0; i < q.length; i += 4) if (Math.hypot(t.x0 + q[i] / 10 - a, t.y0 + q[i + 1] / 10 - b) < 5) return true; return false; };
  if (p[0] !== x && treeNear(p[0], p[1]) || !up && !west.deckAt(x, y) && treeNear(p[0], p[1])) out: for (let r = 3; r < 16; r += 3) for (let a = 0; a < 6.28; a += .52) { const X = p[0] + Math.cos(a) * r, Y = p[1] + Math.sin(a) * r; if (!isSolid(X, Y) && !treeNear(X, Y)) { p[0] = X; p[1] = Y; break out; } }
  if (yaw === undefined) { const s = nearestStreets(p[0], p[1])[0]; if (s && s[1] < 30) { const a = Math.PI / 2 - s[2]; h = Math.cos(a - rig.yaw) > 0 ? a : a + Math.PI; if (s[1] < 9) kerb: for (const sd of [1, -1]) for (const al of [0, 5, -5, 10, -10]) { // step onto the sidewalk: two meters out from the building line
    const ox = s[3] + Math.sin(h) * al, oy = s[4] + Math.cos(h) * al, nx = Math.cos(h) * sd, ny = -Math.sin(h) * sd; if (isSolid(ox, oy)) continue;
    for (let d = 5; d < 24; d += .4) if (isSolid(ox + nx * d, oy + ny * d)) { const X = ox + nx * (d - 2), Y = oy + ny * (d - 2); if (d > 6 && !treeNear(X, Y) && ![-1, 1].some(q => isSolid(X + q, Y) || isSolid(X, Y + q))) { p[0] = X; p[1] = Y; h -= sd * .14; break kerb; } break; } } } }
  tween({ x: p[0], y: p[1], dist: 12, yaw: h, pitch: .12 }, 1300, () => { rig.sx = p[0]; rig.sy = p[1]; rig.spitch = 0; rig.z = west.deckAt(p[0], p[1]) || height(p[0], p[1]); rig.eye = rig.z + 1.72; rig.vz = rig.vx = rig.vy = 0; rig.fly = rig.air = rig.sprint = false; setMode('street'); });
  if (!touch && gesture()) grabMouse();
}
// hand the walking or flying camera over to the map camera without a jump
function toMap(keep) { const a = Math.max(0, rig.eye - height(rig.sx, rig.sy)), p = a > 12 ? clamp(-rig.spitch, .12, 1.5) : .25; stopCruise(); rig.pitch = p; rig.dist = clamp(a > 12 ? a / Math.sin(p) : 14, 14, 22000); const k = a > 12 ? rig.dist * Math.cos(p) : 0; rig.x = rig.sx + Math.sin(rig.yaw) * k; rig.y = rig.sy + Math.cos(rig.yaw) * k; bound(); rig.gy = height(rig.x, rig.y); rig.fly = false; setMode('fly', keep); }
function leaveStreet() { toMap(true); tween({ dist: Math.max(420, rig.dist * 1.2), pitch: .62 }, 1300); }
function goTo(x, y, o = {}) { if (rig.mode === 'street') toMap(true); tween({ x, y, dist: 600, pitch: .55, ...o }, 1500); }
// the ground you are aiming at, or straight below
function aim() { const g = toGround(innerWidth / 2, innerHeight / 2, height(rig.sx, rig.sy)); return g && Math.hypot(g[0] - rig.sx, g[1] - rig.sy) < 3000 ? g : [rig.sx, rig.sy]; }
function land(g) { if (rig.mode === 'street') { g = g || aim(); toMap(true); } else g = g || [rig.x, rig.y]; enterStreet(...g); }
function setMap(on) { rig.map = on; if (on) { rig.tw = null; if (rig.mode === 'street') toMap(); else hint(); } else if (rig.mode === 'fly' && !rig.tw) toFlight(); }
function dolly(d) { const a = Math.max(18, above()), m = clamp(d * a * .0016, -400, 400), c = Math.cos(rig.spitch); step(Math.sin(rig.yaw) * c * m, Math.cos(rig.yaw) * c * m); rig.z = Math.max(floorAt(rig.sx, rig.sy, rig.z) + .5, Math.min(3200, rig.z + Math.sin(rig.spitch) * m)); }

const keys = new Set(), typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'range';
const taps = {};
addEventListener('keydown', e => {
  if (typing(e)) return; const k = e.key.toLowerCase(), st = rig.mode === 'street'; if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^arrow/.test(k) || k === ' ') { if (e.target.type === 'range' || e.target.tagName === 'BUTTON' && k === ' ') return; e.preventDefault(); }
  if ($('info').open) return; keys.add(k); if (e.repeat) return; const now = performance.now(), twice = now - (taps[k] || -1e4) < 320; taps[k] = twice ? -1e4 : now;
  if (rig.cruise && (k === 'arrowleft' || k === 'a')) rig.cruise.turn = -1; if (rig.cruise && (k === 'arrowright' || k === 'd')) rig.cruise.turn = 1;
  if (st && !rig.tw) {
    if (/^[wasd]$/.test(k)) keyGrab();
    if (k === ' ' && !rig.cruise) { if (twice) { rig.fly = !rig.fly; rig.vz = 0; rig.air = true; hint(); } else if (!rig.fly && !rig.air) { rig.vz = 6.4; rig.air = true; } }
    if (k === 'w' && twice) rig.sprint = true; if (k === 'e') { if (look) freeMouse(); else { setLook('soft'); grabMouse(); } } if (k === 'h') legend($('keys').hidden);
  }
  if (k === 'm' && !touch && !rig.tw) setMap(!rig.map); if (k === 'enter' && !rig.tw && e.target.tagName !== 'BUTTON' && aloft()) land();
  if (k === 'escape' && !locked() && now - lockT > 400) { if (!$('card').hidden) closeCard(); else if (st && !aloft()) leaveStreet(); }
  if (k === '/') { e.preventDefault(); freeMouse(); $('q').focus(); }
});
addEventListener('keyup', e => { const k = e.key.toLowerCase(); keys.delete(k); if (k === 'w') rig.sprint = false; }); addEventListener('blur', () => keys.clear());

const cv = $('gl'), ptr = new Map(); let grab = null, moved = 0, btn = 0, pinch = null, lastTap = 0;
cv.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('click', e => { const b = e.target.closest('button'); if (b && e.detail && rig.mode === 'street') b.blur(); }); // so Space jumps instead of pressing the last button again
cv.addEventListener('pointerdown', e => {
  document.activeElement && document.activeElement.blur();
  if (rig.mode === 'street' && e.pointerType === 'mouse' && !rig.tw) { // click: what is that? twice: take me there. The first one also captures the pointer
    const m = look === 'lock' ? [innerWidth / 2, innerHeight / 2] : [e.clientX, e.clientY], now = performance.now(); if (!look) setLook('soft'); if (canLock !== false) grabMouse(); if (e.button) return;
    if (now - lastTap < 340 && aloft()) { lastTap = 0; const g = toGround(...m, height(rig.sx, rig.sy)); if (g && Math.hypot(g[0] - rig.sx, g[1] - rig.sy) < 6000) { closeCard(); land(g); } } else { lastTap = now; tap(...m); } return;
  }
  if (locked() || !rig.map && rig.tw) return;
  cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); btn = e.button || (e.ctrlKey || e.shiftKey ? 2 : 0); moved = 0; spin[0] = spin[1] = slide[0] = slide[1] = 0; ptr.t = performance.now(); if (rig.mode === 'fly') { rig.tw = null; grab = flat(e.clientX, e.clientY, rig.gy); } pinch = null; });
// the name labels float over the view, so following the pointer has to work across them as well
const still = () => { edge[0] = edge[1] = 0; hoverAt = null; soft.p = null; }, overView = e => e.target === cv || e.target.closest && e.target.closest('#labels');
document.documentElement.addEventListener('pointerleave', still);
addEventListener('pointermove', e => { if (locked() || look !== 'soft' || e.pointerType !== 'mouse') return; if (overView(e)) soft(e); else still(); });
// Browsers hand over the pointer only after a click or a key press, so the first movement key asks for it too.
function keyGrab() { if (look === 'soft' && !freed && canLock !== false) grabMouse(); }
function soft(e) { // no capture allowed here: follow the pointer, and keep turning while it rests near the edge of the view
  if (!document.hasFocus()) window.focus(); // inside a frame the keys arrive only once it has focus
  const p = soft.p, w = innerWidth, h = innerHeight, z = (v, n) => { const a = Math.min(.18 * n, 170); return v < a ? -(((a - v) / a) ** 1.5) : v > n - a ? ((v - n + a) / a) ** 1.5 : 0; };
  if (p) turn((e.clientX - p[0]) * 1.3, (e.clientY - p[1]) * 1.1); soft.p = [e.clientX, e.clientY]; const k = freed ? 0 : 1; edge[0] = z(e.clientX, w) * 1.9 * k; edge[1] = z(e.clientY, h) * .5 * k; hoverAt = soft.p;
}
const turn = (dx, dy) => { if (Math.abs(dx) > 260 || Math.abs(dy) > 260 || rig.tw) return; rig.yaw += dx * .0022; rig.spitch = clamp(rig.spitch - dy * .0022, -1.5, 1.5); if (rig.cruise && dx) rig.cruise.look = 2.5; };
cv.addEventListener('pointermove', e => { // the first event after a capture can carry a jump
  if (locked()) return performance.now() - lockT < 80 ? undefined : turn(e.movementX, e.movementY);
  if (look === 'soft' && e.pointerType === 'mouse') return;
  const p = ptr.get(e.pointerId); if (!p) { hoverAt = [e.clientX, e.clientY]; return; } const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.abs(dx) + Math.abs(dy); p[0] = e.clientX; p[1] = e.clientY;
  const now = performance.now(), dt = Math.max(8, now - ptr.t) / 1000;
  if (rig.mode === 'street') {
    if (ptr.size > 1) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) rig.fly ? dolly((d - pinch.d) * 2.4) : walkBy((d - pinch.d) * .05); pinch = { d }; return; }
    const k = 2.7 / clamp(Math.min(innerWidth, innerHeight), 320, 800), w = dx * k, v = dy * k * .8; ptr.t = now; rig.yaw += w; rig.spitch = clamp(rig.spitch - v, -1.4, 1.4); spin[0] = lerp(spin[0], clamp(w / dt, -5, 5), .5); spin[1] = lerp(spin[1], clamp(v / dt, -3, 3), .5); if (rig.cruise) rig.cruise.look = 2; return;
  }
  if (ptr.size === 2) { // zoom and move together. Turning and tilting start only once the fingers clearly mean it
    const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), an = Math.atan2(b[1] - a[1], b[0] - a[0]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, sw = v => Math.atan2(Math.sin(v), Math.cos(v));
    if (!pinch) { pinch = { d, an, mx, my, d0: d, an0: an, my0: my, z: rig.dist }; return; } const P = pinch;
    if (!P.tilt && !P.rot && Math.abs(sw(an - P.an0)) > .22) P.rot = true; if (!P.tilt && !P.rot && Math.abs(my - P.my0) > 24 && Math.abs(d / P.d0 - 1) < .1) P.tilt = true;
    if (P.tilt) rig.pitch = clamp(rig.pitch + (my - P.my) * .006, .08, 1.5); else { place(); const g0 = flat(P.mx, P.my, rig.gy), g1 = flat(mx, my, rig.gy); if (g0 && g1 && Math.hypot(g0[0] - g1[0], g0[1] - g1[1]) < rig.dist) { rig.x += g0[0] - g1[0]; rig.y += g0[1] - g1[1]; place(); } zoom(P.d / d, mx, my); if (P.rot) rig.yaw -= sw(an - P.an); }
    P.d = d; P.an = an; P.mx = mx; P.my = my; return;
  }
  if (btn === 2 || btn === 1) { rig.yaw += dx * .005; rig.pitch = clamp(rig.pitch + dy * .004, .06, 1.52); return; }
  place(); const n = flat(e.clientX, e.clientY, rig.gy), x0 = rig.x, y0 = rig.y;
  if (grab && n && Math.hypot(n[0] - grab[0], n[1] - grab[1]) < rig.dist * 4) { rig.x += grab[0] - n[0]; rig.y += grab[1] - n[1]; }
  else { const k = rig.dist * .0014, c = Math.cos(rig.yaw), s = Math.sin(rig.yaw); rig.x += (-dx * c + dy * s) * k; rig.y += (dx * s + dy * c) * k; }
  if (touch) { ptr.t = now; slide[0] = lerp(slide[0], (rig.x - x0) / dt, .4); slide[1] = lerp(slide[1], (rig.y - y0) / dt, .4); }
  bound();
});
const up = e => {
  if (!ptr.delete(e.pointerId)) return; const P = pinch, idle = performance.now() - ptr.t > 90; pinch = null; grab = null; if (idle) spin[0] = spin[1] = slide[0] = slide[1] = 0;
  if (rig.mode === 'fly' && ptr.size === 1) { const q = [...ptr.values()][0]; place(); grab = flat(q[0], q[1], rig.gy); slide[0] = slide[1] = 0; moved = 99; if (P && P.z && rig.dist < 70 && rig.dist < P.z * .8) { ptr.clear(); enterStreet(rig.x, rig.y); return; } }
  if (e.type === 'pointerup' && !ptr.size && moved < (touch ? 14 : 7) && btn === 0) {
    slide[0] = slide[1] = 0; if (touch && showLabels) for (const [d] of LE) if (d._o === 1) { const r = d.getBoundingClientRect(); if (e.clientX > r.left - 6 && e.clientX < r.right + 6 && e.clientY > r.top - 8 && e.clientY < r.bottom + 8) return d.click(); }
    if (rig.mode === 'street') return tap(e.clientX, e.clientY); const now = performance.now(); if (now - lastTap < 320) { lastTap = 0; clearTimeout(up.t); dbl(e.clientX, e.clientY); } else { lastTap = now; const x = e.clientX, y = e.clientY; up.t = setTimeout(() => tap(x, y), 260); } } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
const wheel = e => { e.preventDefault(); const d = clamp(e.deltaY * (e.deltaMode ? 24 : 1), -240, 240); if (rig.mode === 'street') { if (rig.tw) return; if (rig.fly) return dolly(-d); if (d > 0) { up.w = (up.w || 0) + d; clearTimeout(up.wt); up.wt = setTimeout(() => up.w = 0, 400); if (up.w > (look ? 420 : 160)) { up.w = 0; leaveStreet(); } } else if (d < 0 && !look) walkBy(-d * .012); return; } if (rig.tw && !rig.map) return; rig.tw = null; zoom(Math.exp(d * .0016), e.clientX, e.clientY); };
for (const el of [cv, $('labels')]) el.addEventListener('wheel', wheel, { passive: false });
function zoom(f, mx, my) {
  const p = flat(mx, my, rig.gy), d0 = rig.dist; rig.dist = clamp(rig.dist * f, 16, 26000); const k = rig.dist / d0;
  if (p && Math.hypot(p[0] - rig.x, p[1] - rig.y) < d0 * 5) { rig.x += (p[0] - rig.x) * (1 - k); rig.y += (p[1] - rig.y) * (1 - k); }
  if (rig.dist < 24 && f < 1 && ptr.size < 2) enterStreet(rig.x, rig.y); bound();
}
const bound = () => { rig.x = clamp(rig.x, -7000, 7800); rig.y = clamp(rig.y, -12000, 12800); };
function walkBy(d) { step(Math.sin(rig.yaw) * d, Math.cos(rig.yaw) * d); }
function step(dx, dy) { const z = rig.z, high = z > height(rig.sx, rig.sy) + 3, r = high ? 1.1 : .45, free = (x, y) => !wallAt(x + r, y, z) && !wallAt(x - r, y, z) && !wallAt(x, y + r, z) && !wallAt(x, y - r, z), inside = high && !free(rig.sx, rig.sy), ok = (x, y) => high ? inside || free(x, y) : tileAt(x, y) && free(x, y); const dk = !rig.fly && west.deckAt(rig.sx, rig.sy), rail = dk && Math.abs(z - dk) < .3, on = (x, y) => !rail || west.deckAt(x + (x - rig.sx) * 2, y + (y - rig.sy) * 2) || height(x, y) > z - 1.3; const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / .5)); let hit = false; for (let i = 0; i < n; i++) { const ax = dx / n, ay = dy / n; if (ok(rig.sx + ax, rig.sy + ay) && on(rig.sx + ax, rig.sy + ay)) { rig.sx += ax; rig.sy += ay; } else if (ok(rig.sx + ax, rig.sy) && on(rig.sx + ax, rig.sy)) rig.sx += ax; else if (ok(rig.sx, rig.sy + ay) && on(rig.sx, rig.sy + ay)) rig.sy += ay; else { hit = true; break; } } if (hit && !high && wallAt(rig.sx, rig.sy, z)) { const f = freeSpot(rig.sx, rig.sy); rig.sx = f[0]; rig.sy = f[1]; } return !hit; }

function startCruise() {
  if (rig.mode !== 'street' || above() > 4) { land(); const o = rig.tw.done; rig.tw.done = () => { o(); startCruise(); }; return; }
  let best = null; for (const w of W_) for (let i = 1; i < w.p.length; i++) { const a = w.p[i - 1], b = w.p[i]; if (Math.abs(a[0] - rig.sx) > 260 || Math.abs(a[1] - rig.sy) > 260) continue; const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((rig.sx - a[0]) * dx + (rig.sy - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), L = Math.hypot(dx, dy) || 1, d = Math.hypot(a[0] + dx * t - rig.sx, a[1] + dy * t - rig.sy), al = (dx * Math.sin(rig.yaw) + dy * Math.cos(rig.yaw)) / L, dir = w.ow || al >= 0 ? 1 : -1, sc = d + (1 - al * dir) * 14; if (!best || sc < best.sc) best = { sc, w, i: dir > 0 ? i : i - 1, d: dir, s: dir > 0 ? t * L : (1 - t) * L, ln: 0 }; }
  if (!best) return say('No street close enough to drive. Walk to one first.'); rig.cruise = { ...best, turn: 0, look: 0, v: 0 }; $('drive').setAttribute('aria-pressed', 'true'); say(touch ? 'Driving. Push the stick left or right to turn at the next corner, pull back to stop.' : 'Driving. Left and right arrows turn at the next corner.');
}
function stopCruise() { if (rig.cruise) { rig.cruise = null; $('drive').setAttribute('aria-pressed', 'false'); } }
function cruiseStep(dt) {
  const c = rig.cruise; c.v = Math.min(11, c.v + dt * 5); c.s += c.v * dt; let q = pos(c), g = 0;
  while (c.s > q[3] && g++ < 5) { c.s -= q[3]; const k = c.w.p[c.i], cross = c.turn && (vtx.get(k[2]) || []).length > 1, nx = c.w.p[c.i + c.d]; if (nx && !cross) c.i += c.d; else { const o = follow(c, c.turn); if (!o) { stopCruise(); say('End of this street.'); return; } if (cross && Math.abs(o[3]) > .6) c.turn = 0; else if (cross && nx) { c.i += c.d; q = pos(c); continue; } c.w = o[0]; c.i = o[1]; c.d = o[2]; } q = pos(c); }
  const f = Math.min(1, dt * 3.2), hd = Math.PI / 2 - q[2]; rig.sx += (q[0] - rig.sx) * f; rig.sy += (q[1] - rig.sy) * f; rig.z = height(rig.sx, rig.sy); if (c.h === undefined) c.h = hd; const dh = Math.atan2(Math.sin(hd - c.h), Math.cos(hd - c.h)) * Math.min(1, dt * 1.9); c.h += dh; c.look = Math.max(0, c.look - dt); if (c.look) rig.yaw += dh; else { const h = c.h; rig.yaw += Math.atan2(Math.sin(h - rig.yaw), Math.cos(h - rig.yaw)) * Math.min(1, dt * 1.7); rig.spitch *= 1 - Math.min(1, dt); }
}
// Touch: a stick for the left thumb, dragging the view with the right. With one thumb only, pushing the stick sideways also turns you.
const pad = { x: 0, y: 0, u: 0 }, spin = [0, 0], slide = [0, 0];
{
  const st = $('stick'), nub = st.firstElementChild; let id = null;
  const set = e => { const r = st.getBoundingClientRect(), R = r.width * .36; let x = (e.clientX - r.left - r.width / 2) / R, y = (r.top + r.height / 2 - e.clientY) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } nub.style.transform = `translate(${x * R}px,${-y * R}px)`; const dz = v => Math.abs(v) < .14 ? 0 : (v - Math.sign(v) * .14) / .86; x = dz(x); y = dz(y);
    if (rig.cruise) { if (Math.abs(x) > .6) rig.cruise.turn = Math.sign(x); pad.x = 0; pad.y = y < -.6 ? -1 : 0; } else { pad.x = x; pad.y = y; } rig.sprint = !rig.cruise && l > .97 && y > .5; };
  const off = e => { if (e.pointerId !== id) return; id = null; pad.x = pad.y = 0; rig.sprint = false; nub.style.transform = ''; };
  st.addEventListener('pointerdown', e => { e.preventDefault(); if (id !== null) return; id = e.pointerId; st.setPointerCapture(id); set(e); }); st.addEventListener('pointermove', e => { if (e.pointerId === id) set(e); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) st.addEventListener(k, off);
  for (const [b, v] of [['up', 1], ['down', -1]]) { $(b).addEventListener('pointerdown', e => { e.preventDefault(); $(b).setPointerCapture(e.pointerId); pad.u = v; }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) $(b).addEventListener(k, () => pad.u = 0); }
  $('flyb').onclick = () => { if (rig.mode !== 'street' || rig.tw) return; stopCruise(); if (rig.fly) { if (above() > 12) land([rig.sx, rig.sy]); else { rig.fly = false; rig.air = true; } } else { rig.fly = rig.air = true; rig.vz = 46; } hint(); };
  for (const k of ['gesturestart', 'gesturechange']) document.addEventListener(k, e => e.preventDefault()); // Safari would zoom the whole page
}

function place() {
  if (rig.mode === 'street') { cam.position.set(rig.sx, rig.eye + rig.bob, -rig.sy); dirOf(rig.yaw, -rig.spitch, tmp).add(cam.position); }
  else { const d = dirOf(rig.yaw, rig.pitch, tmp).multiplyScalar(rig.dist); cam.position.set(rig.x - d.x, rig.gy - d.y, -rig.y - d.z); const h = height(cam.position.x, -cam.position.z) + 3; if (cam.position.y < h) cam.position.y = h; tmp.set(rig.x, rig.gy, -rig.y); }
  cam.lookAt(tmp); cam.updateMatrixWorld();
}
function move(dt, real = dt) { // real: time since the last frame, less strictly capped, so a flight takes as long on a slow device
  if (rig.tw) {
    const w = rig.tw; w.t = Math.min(1, w.t + real * 1000 / w.ms); const e = w.t < .5 ? 4 * w.t ** 3 : 1 - (-2 * w.t + 2) ** 3 / 2; for (const k of ['x', 'y', 'yaw', 'pitch']) rig[k] = lerp(w.from[k], w.to[k], e);
    rig.dist = Math.exp(lerp(Math.log(w.from.dist), Math.log(w.to.dist), e)) + w.hop * Math.sin(Math.PI * e) ** 2 * .9; rig.gy = height(rig.x, rig.y); if (w.t >= 1) { rig.tw = null; w.done ? w.done() : rig.map ? freeMouse() : toFlight(); } return;
  }
  const K = (...a) => a.some(k => keys.has(k)) ? 1 : 0, f = K('w', 'arrowup') - K('s', 'arrowdown') + pad.y, solo = !ptr.size, s = K('d') - K('a') + pad.x * (solo ? .3 : 1), t = K('arrowleft') - K('arrowright') - (solo ? pad.x * Math.abs(pad.x) * .85 : 0), run = keys.has('shift');
  if (rig.mode === 'street') {
    if (touch && !ptr.size) { rig.yaw += spin[0] * dt; rig.spitch = clamp(rig.spitch - spin[1] * dt, -1.4, 1.4); const q = Math.exp(-dt * 7); spin[0] *= q; spin[1] *= q; }
    rig.yaw += edge[0] * dt; rig.spitch = clamp(rig.spitch - edge[1] * dt, -1.5, 1.5);
    if (rig.cruise) { if (f) stopCruise(); else cruiseStep(dt); } else {
      const gz = height(rig.sx, rig.sy), alt = Math.max(0, rig.z - gz), fast = (run && !rig.fly || rig.sprint) && f > 0; rig.yaw -= t * dt * 1.5;
      const sp = rig.fly ? Math.min(260, 11 + alt * .16) * (fast ? 2.4 : 1) : fast ? 13 : 4.6, S = Math.sin(rig.yaw), C = Math.cos(rig.yaw), l = Math.max(1, Math.hypot(f, s)), tx = (S * f + C * s) / l * sp, ty = (C * f - S * s) / l * sp, k = Math.min(1, dt * (rig.fly ? 4 : rig.air ? 2.5 : 10)); rig.vx += (tx - rig.vx) * k; rig.vy += (ty - rig.vy) * k; const mv = Math.hypot(rig.vx, rig.vy);
      if (mv > .05 && !step(rig.vx * dt, rig.vy * dt) && rig.fly) rig.vx = rig.vy = 0; if (rig.fly) { rig.sx = clamp(rig.sx, -7000, 7800); rig.sy = clamp(rig.sy, -12000, 12800); }
      const fl = floorAt(rig.sx, rig.sy, rig.z), wet = !tileAt(rig.sx, rig.sy);
      if (rig.fly) { const u = K(' ') - K('shift') + pad.u, vz = u * Math.min(190, 9 + alt * .14); rig.vz += (vz - rig.vz) * Math.min(1, dt * 6); rig.z = Math.min(3200, rig.z + rig.vz * dt); const lo = wet ? fl + 6 : fl; if (rig.z < lo) { rig.z = lo; rig.vz = 0; if (!wet && u < 0) { rig.fly = false; rig.air = false; hint(); } } }
      else if (rig.air || rig.z - fl > .7) { rig.air = true; rig.vz = Math.max(-55, rig.vz - 19 * dt); rig.z += rig.vz * dt; if (rig.z <= fl) { rig.z = fl; rig.vz = 0; rig.air = false; if (wet) { rig.fly = true; rig.z = fl + 6; hint(); say('That is water. Flying again.'); } } }
      else rig.z += (fl - rig.z) * Math.min(1, dt * 14);
      if (!calm) { rig.st = (rig.st || 0) + mv * dt; rig.bob = rig.fly || rig.air ? rig.bob * .9 : Math.sin(rig.st * 2.1) * .028 * Math.min(1, mv / 3); }
      const fv = lerp(68, 50, clamp((alt - 20) / 260, 0, 1)) + (fast && mv > 6 && !calm ? 5 : 0); if (Math.abs(cam.fov - fv) > .05) { cam.fov += (fv - cam.fov) * Math.min(1, dt * 5); cam.updateProjectionMatrix(); }
    }
    rig.eye = rig.z + 1.72;
  } else {
    if (slide[0] || slide[1]) { rig.x += slide[0] * dt; rig.y += slide[1] * dt; const q = Math.exp(-dt * 4.5); slide[0] *= q; slide[1] *= q; if (Math.hypot(...slide) < rig.dist * .004) slide[0] = slide[1] = 0; bound(); }
    rig.yaw -= t * dt * 1.2; if (f || s) { const k = rig.dist * .8 * dt * (run ? 2.5 : 1), S = Math.sin(rig.yaw), C = Math.cos(rig.yaw); rig.x += (S * f + C * s) * k; rig.y += (C * f - S * s) * k; bound(); }
    const z = K('-', '_', 'f') - K('=', '+', 'r'); if (z) { rig.dist = clamp(rig.dist * Math.exp(z * dt * 1.4), 24, 26000); }
    rig.gy += (height(rig.x, rig.y) - rig.gy) * Math.min(1, dt * 6);
  }
}

/* ---------- detail streaming ---------- */
function stream() {
  const px = cam.position.x, py = -cam.position.z, pz = cam.position.y, st = rig.mode === 'street' && pz - height(px, py) < 60, L = [];
  for (const t of tiles.values()) { const dx = Math.max(t.x0 - px, 0, px - t.x0 - TS), dy = Math.max(t.y0 - py, 0, py - t.y0 - TS), d = Math.hypot(dx, dy, Math.max(0, pz - (t.top || 0) * .7)); t.d = d; L.push(t); }
  L.sort((a, b) => a.d - b.d); let jobs = 0, paints = 0, rj = 0;
  const NR = touch ? 420 : st ? 620 : 900, low = st || pz - height(px, py) < 45, DW = 128;
  L.forEach((t, i) => {
    const g = !t.core ? (t.d < 2500 ? 256 : 128) : t.d < (st ? 45 : 60) ? maxTex : t.d < 420 ? Math.min(2048, maxTex) : t.d < 1500 ? 1024 : t.d < 3500 ? 512 : 256;
    if (first && first.hold) return; // a link is still waiting for its buildings: no fine detail yet
    if (!t.painting && (g > t.gsize || g * 4 <= t.gsize && t.d > 700) && paints < 3) { t.painting = 1; paints++; wOf(t.k).postMessage({ t: 'paint', k: t.k, size: g }); }
    if (t.core && low && t.d < 60 && !t.detReq && t.gsize >= 1024) { const q = v => clamp(Math.round((v - DW / 2) / 32) * 32, 0, TS - DW), sub = [q(px - t.x0), q(py - t.y0), DW]; if (sub.join() !== t.detAt) { t.detReq = 1; wOf(t.k).postMessage({ t: 'paint', k: t.k, size: touch ? 1536 : 2048, sub }); } }
    else if (t.detAt && (t.d > 160 || !low && pz > 400)) { t.det.tDet.value.dispose(); t.det.tDet.value = null; if (t.det.tMask.value) { t.det.tMask.value.dispose(); t.det.tMask.value = null; } if (t.det.tDir.value) { t.det.tDir.value.dispose(); t.det.tDir.value = null; } t.det.detR.value.w = 0; t.detAt = null; }
    if (t.core && low && t.d < 130 && !t.curb && !t.curbReq) { t.curbReq = 1; wOf(t.k).postMessage({ t: 'curb', k: t.k }); } else if (t.curb && (t.d > 320 || !low && pz > 400)) { t.grp.remove(t.curb); t.curb.geometry.dispose(); t.curb = null; }
    const gr = t.core ? (t.d < 900 ? 1 : 2) : 8; if (gr !== t.gres) { t.ground.geometry.dispose(); t.ground.geometry = groundGeo(t.h, gr); t.gres = gr; }
    if (t.treem) { t.treem.visible = t.d < (touch ? 2200 : 5200); t.treem.geometry = t.d > 800 ? tinyTree : farTree; }
    if (!t.b) return;
    if (t.d < NR && i < 40) { t.wantNear = true; if (!t.near && !t.nearReq && jobs < 4) { t.nearReq = true; jobs++; wOf(t.k).postMessage({ t: 'near', k: t.k }); } }
    else if (t.d > NR * 1.35) { t.wantNear = false; if (t.near) { t.grp.remove(t.near); t.near.geometry.dispose(); t.near = null; t.roof = null; t.far.visible = true; shadowDirty = true; } }
    const u = t.mat.userData.u; if (t.d < (touch ? 350 : st ? 300 : 1300)) { if (!u.tRoof.value && !t.rq && rj < 2) { rj++; t.rq = true; roofTex(t).then(x => { t.rq = false; if (x) { u.tRoof.value = x; u.roofOn.value = 1; } }); } }
    else if (t.d > 1900 && u.tRoof.value) { u.tRoof.value.dispose(); u.tRoof.value = null; u.roofOn.value = 0; }
  });
}
const roofImg = new Map(); let roofSet;
async function roofTex(t) {
  const a = Math.floor(t.i / 3), b = Math.floor(t.j / 3), k = a + '_' + b; if (!roofSet.has(k)) { t.rq = true; return null; }
  if (!roofImg.has(k)) { roofImg.set(k, fetch('data/roofs/' + k + '.jpg').then(r => r.ok ? r.blob() : null).catch(() => null)); }
  const bl = await roofImg.get(k); if (!bl) return null; const c = t.i - a * 3, r = 2 - (t.j - b * 3);
  try { const im = await createImageBitmap(bl, c * 1024, r * 1024, 1280, 1280), x = new THREE.Texture(im); x.flipY = false; x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; x.onUpdate = () => { im.close(); x.onUpdate = null; }; x.needsUpdate = true; return x; } catch { return null; }
}
let lastPool = null, lastSh = null;
function around() {
  const px = cam.position.x, py = -cam.position.z, agl = cam.position.y - height(px, py), low = agl < 260, far = rig.mode === 'street' || agl < 60 ? 0 : Math.min(.5, (agl * 1.3 + 90) / (Math.hypot(rig.x - px, rig.y - py) + 1)), fx = lerp(px, rig.x, far), fy = lerp(py, rig.y, far); // the detail goes where the bottom of the picture meets the ground
  if (!lastPool || lastPool[2] !== low || low && Math.hypot(lastPool[0] - fx, lastPool[1] - fy) > 18 || lastPool[3] !== tiles.size || life.stale || fleet.ready !== lastPool[4]) { life.stale = false; lastPool = [fx, fy, low, tiles.size, fleet.ready]; refreshPools(fx, fy, low); if (low) refreshStores(fx, fy, rig.mode === 'street' ? 330 : 420); else { stores.count = awn.count = marq.count = blades[0].count = blades[1].count = 0; nearStores = []; } shadowDirty = true; }
  return low;
}
function shadows() {
  const st = rig.mode === 'street', up = st ? Math.max(0, rig.eye - height(rig.sx, rig.sy)) : 0, R = st ? 170 + Math.min(3400, up * 1.7) : clamp(rig.dist * .95, 160, 3600), ah = 90 + up * .8, cx = st ? rig.sx + Math.sin(rig.yaw) * ah : rig.x, cy = st ? rig.sy + Math.cos(rig.yaw) * ah : rig.y;
  if (!shadowDirty && lastSh && Math.hypot(lastSh[0] - cx, lastSh[1] - cy) < R * .07 && Math.abs(lastSh[2] / R - 1) < .12) return;
  if (shadows.t && performance.now() - shadows.t < 130) return; shadows.t = performance.now(); lastSh = [cx, cy, R]; shadowDirty = false;
  const s = sun.shadow.camera, d = U.sunDir.value, h = height(cx, cy); s.left = s.bottom = -R; s.right = s.top = R; s.near = 1; s.far = 4200 + R * 2; s.updateProjectionMatrix(); sun.shadow.normalBias = R / 900; sun.target.position.set(cx, h, -cy); sun.position.set(cx, h, -cy).addScaledVector(d, 2100 + R); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true;
}

/* ---------- picking + card ---------- */
let hoverAt = null;
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
function hit(mx, my, maxD) {
  pick(mx, my); ray.far = maxD || 9000; const M = [], r = ray.ray; for (const t of tiles.values()) { const m = t.near || t.far; if (m && t.d < ray.far) M.push(m); }
  const h = ray.intersectObjects(M, false)[0]; ray.far = Infinity; if (!h) return null; const b = h.object.geometry.attributes.aB.getX(h.face.a); return { t: h.object.userData.t, b, d: h.distance, p: h.point, n: h.face.normal, r };
}
function storeHit(mx, my) { if (!nearStores.length) return null; const g = pick(mx, my), h = ray.intersectObject(stores, false)[0]; return h && nearStores[h.instanceId] ? { l: nearStores[h.instanceId], d: h.distance } : null; }
function tap(mx, my) {
  if (rig.tw) return; const h = hit(mx, my), s = storeHit(mx, my), g = toGround(mx, my, rig.mode === 'street' ? rig.eye - 1.7 : rig.gy), gd = g ? Math.hypot(g[0] - cam.position.x, g[1] + cam.position.z, cam.position.y - height(...g)) : 1e9;
  if (s && s.d < (h ? h.d + .6 : 1e9)) { show(s.l[4], s.l[1][6], s.l[1][0]); return; }
  if (h && h.d < gd + 1) { const n = h.n; show(h.t, h.b, undefined, n && Math.abs(n.y) < .5 ? { p: [h.p.x, -h.p.z, h.p.y], n: [n.x, -n.z] } : undefined); return; }
  closeCard(); if (touch && rig.mode === 'street' && g && gd < 160) glide(g);
}
function glide(g) { const d = Math.hypot(g[0] - rig.sx, g[1] - rig.sy), n = 40, ms = clamp(d * 45, 300, 2200), dx = (g[0] - rig.sx) / n, dy = (g[1] - rig.sy) / n; stopCruise(); let i = 0; const f = () => { if (rig.mode !== 'street' || i++ >= n || !step(dx, dy)) return; setTimeout(f, ms / n); }; f(); }
function dbl(mx, my) { if (rig.mode === 'street') return; const g = toGround(mx, my, rig.gy); if (g) enterStreet(g[0], g[1]); }
const cap = s => s.replace(/\b[A-Z]{3,}\b/g, w => w[0] + w.slice(1).toLowerCase());
const CATN = { food: 'Restaurant', cafe: 'Cafe', bar: 'Bar', grocery: 'Food and drink store', clothing: 'Clothing and accessories', beauty: 'Beauty and personal care', pharmacy: 'Pharmacy', bank: 'Bank', laundry: 'Laundry and dry cleaning', electronics: 'Electronics', home: 'Home and hardware', culture: 'Culture and entertainment', hotel: 'Hotel', fitness: 'Fitness', gallery: 'Art gallery', shop: 'Shop', school: 'School', worship: 'Place of worship', health: 'Health', civic: 'Public service', sweets: 'Bakery and sweets', unnamed: 'Shop', vacant: 'Vacant storefront' };
const SRC = ['Shape from the city 3D survey', 'Shape from OpenStreetMap 3D parts', 'Shape from the city footprint and roof height'];
let sel = null;
function show(t, b, store, at) {
  const r = t.b[b], ft = Math.round(r[7] / 10 * 3.28084), S = [...(t.s || []).filter(s => s[6] === b).map(s => [s[0], s[1]]), ...(t.v || []).filter(s => s[2] === b).map(s => [s[0], s[1]])];
  sel = { t, b, x: t.x0 + r[16], y: t.y0 + r[17], h: Math.max(r[7], r[19]) / 10, at }; stopWin(); U.sel.value = b; U.selTile.value = t.id;
  const title = store || r[1] || r[2] || 'Unnamed building', sub = store ? CATN[index.cats[(S.find(s => s[0] === store) || [0, 0])[1]]] + (r[2] ? ' at ' + r[2] : '') : r[1] && r[2] ? r[2] : '';
  const F = [['Roof height', ft + ' ft'], ['Floors', r[5]]]; if (r[4]) F.push(['Built', r[4]]); if (r[3]) F.push(['Use', index.cls[r[3][0]] || r[3]]); if (r[6] > 1) F.push(['Homes', r[6].toLocaleString()]); if (r[13]) F.push(['Architect', r[13]]); if (r[14]) F.push(['Style', r[14]]); if (r[15]) F.push(['Historic district', cap(r[15]).replace(/ Historic District/i, '')]);
  $('ct').textContent = title; $('cs').textContent = sub; $('cf').innerHTML = F.map(([a, v]) => `<div><dt>${a}</dt><dd>${esc(v)}</dd></div>`).join(''); for (const k of ['cr', 'cw', 'cb']) $(k).innerHTML = '';
  const N = S.filter(s => s[0]), nU = S.filter(s => index.cats[s[1]] === 'unnamed').length, nV = S.length - N.length - nU, more = [nU && `${nU === 1 ? 'One' : nU} ${N.length ? 'more ' : ''}${nU === 1 ? 'shop' : 'shops'} here ${nU === 1 ? 'is' : 'are'} on the city\'s storefront list, with no name we could confirm.`, nV && `${nV === 1 ? 'One storefront was' : nV + ' storefronts were'} reported empty at the end of 2025.`].filter(Boolean).join(' ');
  $('cl').innerHTML = (N.length ? '<ul>' + N.map(s => `<li${s[0] === store ? ' class="on"' : ''}><span>${esc(s[0])}</span><small>${CATN[index.cats[s[1]]]}</small></li>`).join('') + '</ul>' : '') + (more ? `<p class="fine">${more}</p>` : '');
  $('cn').textContent = SRC[r[18]] + (lmOf(r) ? lmOf(r).plain ? ', with its facade drawn by hand' : ', with landmark details modeled by hand' : '') + (r[0] ? '. City building no. ' + r[0] + '.' : '.'); { const a = document.createElement('a'); a.textContent = 'Something wrong here? Tell us'; a.target = '_blank'; a.rel = 'noopener'; a.href = (CONTACT ? 'mailto:' + CONTACT + '?subject=' : 'https://github.com/mikecavallo/manhattan-3d/issues/new?title=') + encodeURIComponent('Map fix: ' + title) + '&body=' + encodeURIComponent(`Building: ${title}${sub ? ', ' + sub : ''}\nCity building no.: ${r[0] || 'none'}\nSpot: ${location.href.split('#')[0]}#at=m~${Math.round(sel.x)}~${Math.round(sel.y)}~300~0~0.5${r[0] ? '&b=' + t.k + '.' + r[0] : ''}\n\nWhat is wrong? (a shop that closed or opened, a wrong name, height, year or owner)\n`); $('cn').append(' ', a); } $('csv').setAttribute('aria-pressed', lay.has(t, b)); $('csv').textContent = lay.has(t, b) ? 'Saved' : 'Save'; $('card').hidden = false; tabs(store !== undefined ? 'cl' : 0); frameView(); $('cbody').scrollTop = 0; if (look === 'lock') cardTip();
  const s = sel; if (r[0]) record(t.k, r[0]).then(q => { if (sel !== s || !q) return; $('cr').innerHTML = rentPane(...q); $('cw').innerHTML = ownPane(...q); folioButton(t, b); const shed = () => (life.sheds() || {})[r[0]]; $('cb').innerHTML = worksPane(q[0], shed()); if (!life.sheds()) { life.load(); setTimeout(() => { if (sel === s && shed()) $('cb').innerHTML = worksPane(q[0], shed()); }, 1500); } tabs(store !== undefined ? 'cl' : 0); }).catch(e => { console.warn('City records did not load: ' + e.message); if (sel === s) $('cb').innerHTML = '<p class="fine">The owner, price and rent records did not load. Close this and tap the building again.</p>'; });
}
const TABS = [['cr', 'Rent'], ['cw', 'Owner'], ['cg0', 'Building'], ['cl', 'Shops']]; let tabWant = 'cr';
function tabs(k) {
  const on = TABS.filter(([i]) => i === 'cg0' || $(i).innerHTML), has = i => on.some(t => t[0] === i), a = k && has(k) ? k : has(tabWant) ? tabWant : has('cw') ? 'cw' : 'cg0';
  $('ctabs').innerHTML = on.map(([i, n]) => `<button type="button" role="tab" data-t="${i}" aria-controls="${i}" aria-selected="${i === a}">${n}</button>`).join(''); $('ctabs').hidden = on.length < 2; for (const [i] of TABS) $(i).hidden = i !== a;
}
$('ctabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; tabWant = b.dataset.t; tabs(tabWant); $('cbody').scrollTop = 0; };
// on phones the card covers the lower half, so slide the view up
const sheet = () => innerWidth <= 760 && innerHeight > innerWidth;
function frameView() { document.body.classList.toggle('card', !$('card').hidden); sheet() && !$('card').hidden ? cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * .2, innerWidth, innerHeight) : cam.clearViewOffset(); }
function closeCard() { $('card').hidden = true; frameView(); U.sel.value = -1; sel = null; }
$('cx').onclick = closeCard;
{ const c = $('card'), h = $('chead'); let y0 = null; h.addEventListener('pointerdown', e => { if (!sheet() || e.target.closest('button')) return; y0 = e.clientY; h.setPointerCapture(e.pointerId); }); h.addEventListener('pointermove', e => { if (y0 !== null) c.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; }); const end = e => { if (y0 === null) return; const d = e.clientY - y0; y0 = null; c.style.transform = ''; if (d > 60) closeCard(); }; h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end); }
$('cg').onclick = () => { if (!sel) return; const s = sel, q = nearestStreets(s.x, s.y)[0]; if (!q) return; const back = Math.max(6, Math.min(40, s.h * .5)), a = q[2], sg = Math.random() < .5 ? 1 : -1, x = q[3] + Math.cos(a) * back * sg, y = q[4] + Math.sin(a) * back * sg; if (rig.mode === 'street') toMap(true); enterStreet(x, y, Math.atan2(s.x - x, s.y - y)); };
$('co').onclick = () => { if (sel) goTo(sel.x, sel.y, { dist: Math.max(180, sel.h * 2.4), pitch: .45 }); };

/* ---------- season and weather ---------- */
wx = makeWeather({ scene, post, touch, calm, relight: () => setHour(hour) });
const wxShow = () => { $('season').value = wx.S.season; $('sky').value = wx.S.sky; }; $('season').onchange = e => wx.set(e.target.value); $('sky').onchange = e => { wx.set(e.target.value === 'snow' ? 'winter' : null, e.target.value); wxShow(); }; wxShow();
$('now').onclick = async () => { const n = await wx.now(); wxShow(); $('hour').min = Math.min(4, Math.floor(n.hour)); setHour(n.hour); $('hour').value = n.hour; say(n.text || n.temp !== null ? `Central Park right now: ${[n.temp === null ? '' : n.temp + '°F', n.text.toLowerCase()].filter(Boolean).join(', ')}` : 'New York time set. The weather service did not answer.'); };

/* ---------- layers, shortlist, links ---------- */
const lay = makeLayers({ tiles, U, index: () => index, goTo, show, rig, say: m => say(m), life, link: copyLink, picture, listing: () => listing });
function folioButton(t, b) { lay.get().then(() => { if (!sel || sel.t !== t || sel.b !== b) return; const o = lay.ownerOf(t, b); if (!o || o[1] < 2) return; const e = document.createElement('button'); e.type = 'button'; e.className = 'fol'; e.textContent = `Show all ${o[1]} buildings under this owner`; e.onclick = () => { closeCard(); lay.setOwner(o[0]); }; const d = $('cw').querySelector('.rows'); d && d.after(e); }).catch(() => {}); }
$('csv').onclick = () => { if (!sel) return; lay.toggle(sel.t, sel.b); const on = lay.has(sel.t, sel.b); $('csv').setAttribute('aria-pressed', on); $('csv').textContent = on ? 'Saved' : 'Save'; };
const n1 = v => +v.toFixed(1), n3 = v => +v.toFixed(3);
function viewLink(bare) { // everything needed to stand in the same spot again
  const P = []; if (win && win.S[win.i]) { const s = win.S[win.i]; P.push('window=' + [win.t.k, win.r[0], win.f, n1(s[0]), n1(s[1]), n3(s[2]), n3(s[3])].join('.').replace(/(\.\d*?)0+(?=\.|$)/g, '$1')); P[0] = 'window=' + [win.t.k, win.r[0], win.f, n1(s[0]), n1(s[1]), n3(s[2]), n3(s[3])].join('~'); }
  else P.push(rig.mode === 'street' ? 'at=' + ['s', n1(rig.sx), n1(rig.sy), n1(rig.eye - height(rig.sx, rig.sy)), n3(rig.yaw % 6.28319), n3(rig.spitch)].join('~') : 'at=' + ['m', Math.round(rig.x), Math.round(rig.y), Math.round(rig.dist), n3(rig.yaw % 6.28319), n3(rig.pitch)].join('~'));
  P.push('hour=' + n1(hour)); if (wx.S.season !== 'summer' || wx.S.sky !== 'clear') P.push('wx=' + wx.S.season + '-' + wx.S.sky); if (sel && sel.t.b[sel.b][0]) P.push('b=' + sel.t.k + '.' + sel.t.b[sel.b][0]); if (lay.state) P.push(lay.state); if (!bare) P.push(...listing.link()); return P.join('&');
}
// A headline and a contact line the sender can put on a shared view: an agent's listing, say. It lives in the link and nowhere else.
const listing = (() => {
  let t = '', by = ''; const el = $('note'), clean = (s, n) => String(s || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  const reach = s => esc(s).replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/, m => `<a href="mailto:${m}">${m}</a>`).replace(/\(?\b\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b/, m => `<a href="tel:${m.replace(/\D/g, '')}">${m}</a>`);
  function draw() { el.hidden = !(t || by); el.innerHTML = (t ? `<b>${esc(t)}</b>` : '') + (by ? `<span>${reach(by)}</span>` : '') + '<small>Added by the sender</small><button type="button" aria-label="Hide this note">×</button>'; el.querySelector('button').onclick = () => { el.hidden = true; }; }
  return { get t() { return t; }, get by() { return by; }, set(a, b) { t = clean(a, 90); by = clean(b, 120); draw(); }, dock() { const p = win ? $('win') : document.body; if (el.parentNode !== p) p.prepend(el); }, link: () => [...(t ? ['n=' + encodeURIComponent(t)] : []), ...(by ? ['by=' + encodeURIComponent(by)] : [])] };
})();
function copyLink(h, get) { const u = location.href.split('#')[0].replace(/[?&]embed=?1?/, '') + '#' + (h || viewLink()); if (get) return u; const ok = () => say('Link copied. It opens this exact view.'); if (touch && navigator.share) return navigator.share({ title: 'Manhattan in 3D', url: u }).catch(() => {}); (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(ok, () => { freeMouse(); prompt('Copy this link', u); }); }
function picture() { // the frame on screen, without the buttons, with the credit the map data asks for
  draw(); const w = cv.width, h = cv.height, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), k = Math.max(12, h / 58); x.drawImage(cv, 0, 0); x.font = `600 ${k}px Inter,Helvetica,Arial,sans-serif`; x.textBaseline = 'bottom'; x.shadowColor = 'rgba(0,0,0,.8)'; x.shadowBlur = k * .5; x.fillStyle = '#fff'; x.fillText('Manhattan in 3D', k, h - k * .8); x.textAlign = 'right'; x.font = `400 ${k * .72}px Inter,Helvetica,Arial,sans-serif`; x.fillText('Map data: City of New York, © OpenStreetMap contributors', w - k, h - k * .8);
  c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'manhattan-3d.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); say('Picture saved'); }, 'image/png');
}
if (/[?&]embed/.test(location.search)) { document.body.classList.add('embed'); const a = $('full'); a.hidden = false; a.onclick = () => { a.href = copyLink(null, true); }; }
const byBin = (k, bin) => { const t = tiles.get(k), i = t && t.b ? t.b.findIndex(b => b[0] === +bin) : -1; return i < 0 ? null : [t, i]; };
let goal = null; function readLink() { const h = Object.fromEntries(new URLSearchParams(location.hash.slice(1))); goal = Object.keys(h).length ? h : null; if (goal) listing.set(goal.n, goal.by); if (goal && goal.hour) { setHour(clamp(+goal.hour || 14, 4, 23.9)); $('hour').value = hour; } if (goal && goal.wx) { wx.set(...goal.wx.split('-')); wxShow(); } if (goal && goal.at) { const [m, x, y] = goal.at.split('~'); if (isFinite(x) && isFinite(y) && m === 'm') { const [, , , d, a, p] = goal.at.split('~').map(Number); rig.x = +x; rig.y = +y; rig.dist = clamp(d || 900, 30, 21000); rig.yaw = a || 0; rig.pitch = clamp(p || .5, .1, 1.5); rig.tw = null; } } }
async function spotOf(g) { // where a link points: [x, y, metres around it that have to be in before it opens]
  if (g.view) { const r = (await finder())(g.view.slice(0, 160)); return r && [r.b[2], r.b[3], SUNR, 'Opening the view from ' + (r.b[0] || r.b[1])]; }
  if (g.window) { const [, , , x, y] = g.window.split('~').map(Number); return isFinite(x) && isFinite(y) && [x, y, SUNR, 'Opening the view']; }
  if (g.at && g.at[0] === 's') { const [, x, y] = g.at.split('~').map(Number); return isFinite(x) && isFinite(y) && [x, y, 700]; }
  if (g.b && !g.at) { const [i, j] = g.b.split('.')[0].split('_').map(Number); return isFinite(i) && isFinite(j) && [(i + .5) * TS, (j + .5) * TS, 700]; }
}
function toGoal() { // once what it needs is in
  const g = goal; goal = null; if (!g) return; const at = g.at && g.at.split('~');
  if (g.view) byAddress(g.view.slice(0, 160), /^(ph|pent|top)/i.test(g.floor) ? 999 : parseInt(g.floor) || 0);
  else if (g.window) { const [k, bin, f, x, y, nx, ny] = g.window.split('~'), w = byBin(k, bin); if (w) openWindow(w[0], w[1], { f: +f || 1, p: [+x, +y, 0], n: [+nx, +ny] }); }
  else if (at && at[0] === 's' && at.slice(1).every(v => isFinite(v))) { const [, x, y, e, a, p] = at.map(Number); enterStreet(x, y, a, 1); const k = setInterval(() => { if (rig.mode !== 'street') return; clearInterval(k); rig.spitch = clamp(p, -1.4, 1.4); if (e > 3) { rig.fly = true; rig.eye = height(x, y) + e; rig.z = rig.eye - 1.72; lastPool = null; } }, 60); }
  if (g.b && !g.window && !g.view) { const w = byBin(...g.b.split('.')); if (w) show(...w); }
  if (g.layer) { const [id, a, b] = g.layer.split('.'); lay.setLayer(id, a ? [a / 1000, b / 1000] : 0); } if (g.owner) lay.setOwner(+g.owner); if (g.list) lay.addList(g.list.split('~').map(s => s.split('.')).filter(s => s.length === 2 && +s[1]).map(s => [s[0], +s[1]]).slice(0, 12));
}
addEventListener('hashchange', () => { if (/[#&]at=/.test(location.hash)) { if (win) stopWin(); if (/[#&]at=m/.test(location.hash) && rig.mode === 'street') toMap(true); } readLink(); const g = goal; if (!g || blocksDone >= blocksAll) return toGoal(); spotOf(g).catch(() => null).then(async p => { if (p) { first = { x: p[0], y: p[1] }; await arrived(...p); } if (goal === g) toGoal(); }); });
async function byAddress(q, floor) { // #view=200 East 62nd Street&floor=14 : a listing site can build this from its own addresses
  let r = null, w = null; try { r = (await finder())(q); } catch { return say('The directory did not load. Check your connection and try again.'); }
  if (r) { first = { x: r.b[2], y: r.b[3] }; await arrived(first.x, first.y, SUNR); w = byBin(Math.floor(r.b[2] / TS) + '_' + Math.floor(r.b[3] / TS), r.b[5]); if (!w) for (const k of tiles.keys()) if (w = byBin(k, r.b[5])) break; }
  if (!w) { $('q').value = q; return say('No building found at ' + q + '. Try the search box.'); }
  { const [t, i] = w, q = t.b[i]; t.b.forEach((p, j) => { if (p[2] && p[2] === q[2] && p[1] === q[1] && p[19] > t.b[w[1]][19] + 50) w[1] = j; }); } // a tower and its low wing can share an address: take the tower
  const f = floor || r.floor || (r.top ? 999 : 0); openWindow(w[0], w[1], f ? { f } : undefined); if (!r.exact) say('That number is not on the city’s list. This is the nearest building on the same side of the street.');
}

/* ---------- the view from a window ---------- */
const SUNR = 2960, parkL = []; let dir = null; const directory = () => dir || (dir = J('search.json').catch(e => { dir = null; throw e; })), finder = async () => { const [m, d] = await Promise.all([import('./address.js'), directory()]); return finder.f || (finder.f = m.finder(d.b)); }; // SUNR: how far off a building can still take a window's sun
directory().then(d => { for (const k of d.k) if (k[0]) parkL.push(k); }).catch(() => {});
const askTops = (x, y, R) => Promise.all([...tiles.values()].filter(t => t.b && !t.tops && Math.hypot(t.x0 + 256 - x, t.y0 + 256 - y) < R + 360).map(t => { if (!t.topReq) { let f; const p = new Promise(r => { f = r; }); t.topReq = [p, f]; wOf(t.k).postMessage({ t: 'tops', k: t.k }); } return t.topReq[0]; }));
const views = makeWindows({ tiles, height, askTops, labels: () => labels, parks: () => parkL }); let win = null;
const floorZ = (r, f) => { const fh = r[12] / 100; return r[8] / 10 + (f < 2 ? 1.65 : Math.max(fh, 3.7) + (f - 2) * fh + 1.55); }, floorsOf = r => { const h = (r[19] || r[7]) / 10, fh = r[12] / 100; return Math.max(1, Math.min(r[5] || 999, Math.floor((h - Math.max(fh, 3.7) - 1.2) / fh) + 1 + (h > 6 ? 1 : 0))); };
// at: where on the wall the person tapped { p, n }, or a saved spot
async function openWindow(t, b, at) {
  const r = t.b[b], fl = floorsOf(r); closeCard(); hint();
  let f = at && at.f ? clamp(at.f, 1, fl) : at ? clamp(Math.round((at.p[2] - r[8] / 10 - Math.max(r[12] / 100, 3.7)) / (r[12] / 100) + 1.5), 1, fl) : Math.max(1, Math.round(fl * .7));
  win = { t, b, r, fl, f, i: -1, S: [] }; $('wname').textContent = r[1] || r[2] || 'This building'; $('wf').max = fl; $('wf').disabled = fl < 2; $('win').hidden = false; listing.dock(); document.body.classList.add('win'); stopWin.at = null; $('wout').innerHTML = '<p class="fine">Working out the view.</p>';
  const w = win, base = { x: t.x0 + r[16], y: t.y0 + r[17] }; if (rig.mode === 'street') toMap(true);
  const pick = at && (at.n || at.i !== undefined); w.at = at; w.busy = 1; const S = w.S = views.stops(t, b, floorZ(r, f)); let i = 0;
  if (at && at.p && S.length) { let q = 1e9; S.forEach((s, k) => { const d = Math.hypot(s[0] - at.p[0], s[1] - at.p[1]) + (at.n ? 30 * (1 - s[2] * at.n[0] - s[3] * at.n[1]) : 0); if (d < q) { q = d; i = k; } }); }
  w.i = i; const s = S[i] || [base.x, base.y, 0, 1]; tween({ x: s[0], y: s[1], dist: 60, yaw: Math.atan2(s[2], s[3]), pitch: .12 }, 1100, () => { if (win !== w) return; setMode('street'); w.busy = 0; stand(true); });
  first = { ...base }; await arrived(base.x, base.y, SUNR); if (win !== w) return; await views.load(base.x, base.y); if (win !== w) return; w.ready = 1; w.early = blocksDone < blocksAll;
  if (!pick && !w.busy) { best(w); } else if (!pick) w.pickBest = 1; else if (!w.busy) report();
}
function best(w) { const z = floorZ(w.r, w.f); w.S = views.stops(w.t, w.b, z); let q = -1; w.S.forEach((s, k) => { const v = views.look([s[0] + s[2] * .5, s[1] + s[3] * .5, z], [s[2], s[3]]), g = v.sky + v.sees.length * .06 + Math.min(1, s[4] / 14) * .1; if (g > q) { q = g; w.i = k; } }); stand(true); }
const upright = matchMedia('(max-width:760px) and (orientation:portrait)');
const duck = () => upright.matches ? Math.atan(.85 * (.46 + ($('note').hidden ? 0 : $('note').offsetHeight / innerHeight)) * Math.tan(cam.fov * Math.PI / 360)) : 0; // on an upright phone the panel covers the lower half: look down, so the view sits in the part that shows
function stand(turn) {
  const w = win; if (!w) return; const z = floorZ(w.r, w.f), old = w.S[w.i]; const S = w.S = views.stops(w.t, w.b, z); if (!S.length) { $('wout').innerHTML = '<p class="fine">This building has no open wall at that height. Try another floor.</p>'; return label(w); }
  if (old) { let q = 1e9; S.forEach((s, k) => { const d = Math.hypot(s[0] - old[0], s[1] - old[1]) + 20 * (1 - s[2] * old[2] - s[3] * old[3]); if (d < q) { q = d; w.i = k; } }); } w.i = clamp(w.i, 0, S.length - 1); const s = S[w.i];
  if (w.pickBest && w.ready) { w.pickBest = 0; return best(w); }
  rig.sx = s[0] + s[2] * .45; rig.sy = s[1] + s[3] * .45; rig.eye = z; rig.z = z - 1.72; rig.fly = true; rig.air = false; rig.vx = rig.vy = rig.vz = 0; if (turn) { rig.yaw = Math.atan2(s[2], s[3]); rig.spitch = clamp(-(z - height(rig.sx, rig.sy)) / 900, -.16, -.02) - duck(); } stopWin.at = [rig.sx, rig.sy, z]; lastPool = null; shadowDirty = true; label(w); report();
}
function label(w) { const s = w.S[w.i]; $('wf').value = w.f; $('wt').textContent = `Floor ${w.f} of ${w.fl}` + (s ? `, facing ${facing(s[2], s[3])}` : ''); $('wl').disabled = $('wr').disabled = w.S.length < 2; }
let repT = 0; function report() {
  const w = win; if (!w || !w.ready) return; clearTimeout(repT); repT = setTimeout(() => {
    if (win !== w) return; const s = w.S[w.i]; if (!s) return; const z = floorZ(w.r, w.f), p = [s[0] + s[2] * .5, s[1] + s[3] * .5, z], n = [s[2], s[3]], v = views.look(p, n), u = views.sun(p, n), open = v.sky > .82 ? 'Wide open' : v.sky > .62 ? 'Mostly open' : v.sky > .4 ? 'Partly blocked' : 'Boxed in';
    const mi = v.far > 1609 ? (v.far / 1609).toFixed(1) + ' miles' : Math.round(v.far * 3.281 / 10) * 10 + ' ft', sees = v.sees.slice(0, 7);
    w.rep = { v, u }; $('wout').innerHTML = `<dl class="beds sun">${u.map(d => `<div><dt>Sun, ${d.name}</dt><dd>${hoursT(d.min)}</dd></div>`).join('')}</dl><dl class="rows"><div><dt>Outlook</dt><dd>${open}<small>${v.near < 400 ? 'Nearest building straight ahead at this height: ' + Math.round(v.near * 3.281 / 5) * 5 + ' ft.' : 'Nothing this tall straight ahead.'} You can see about ${mi}.</small></dd></div><div><dt>In view</dt><dd>${sees.length ? esc(sees.join(', ').replace(/^./, c => c.toUpperCase())) : 'Neighboring buildings'}</dd></div><div><dt>Direct sun</dt><dd class="sm">${u.map(d => `${d.name}: ${d.runs.length ? d.runs.join(', ') : 'none'}`).join('<br>')}</dd></div></dl><p class="fine">Measured in this model from surveyed building heights. Trees, awnings and window size are left out, and floor heights are averages.</p>`;
  }, 120);
}
function stopWin() { if (!win) return; stopDay(); win = null; stopWin.at = null; $('win').hidden = true; listing.dock(); document.body.classList.remove('win'); hint(); }
$('wf').oninput = e => { if (win) { win.f = +e.target.value; stand(false); } }; $('wl').onclick = () => { if (win && win.S.length) { win.i = (win.i + win.S.length - 1) % win.S.length; const w = win; stand(true); } }; $('wr').onclick = () => { if (win && win.S.length) { win.i = (win.i + 1) % win.S.length; stand(true); } };
function reportShots(w) { // the view now on screen, and the building from above
  const grab = (a, W) => { const H = W / a | 0, c = document.createElement('canvas'), k = Math.min(cv.width / a, cv.height), sw = k * a; c.width = W; c.height = H; c.getContext('2d').drawImage(cv, (cv.width - sw) / 2, (cv.height - k) / 2, sw, k, 0, 0, W, H); return c.toDataURL('image/jpeg', .9); };
  draw(); const a = grab(1.9, 1500), r = w.r, X = w.t.x0 + r[16], Y = w.t.y0 + r[17], h = r[7] / 10, D = Math.max(230, h * 1.7), s = w.S[w.i], az = Math.atan2(s[2], s[3]) + .35, g = height(X, Y), [n, f] = [cam.near, cam.far];
  cam.near = 15; cam.far = 45000; cam.updateProjectionMatrix(); cam.position.set(X + Math.sin(az) * D * .8, g + h * .6 + D * .62, -(Y + Math.cos(az) * D * .8)); cam.lookAt(X, g + h * .45, -Y); cam.updateMatrixWorld(); U.sel.value = w.b; U.selTile.value = w.t.id; const v = rain => { for (const m of wx.drops) m.visible = rain && m.userData.on; }; v(false); draw(); const b = grab(1.5, 900); v(true);
  U.sel.value = -1; cam.near = n; cam.far = f; cam.updateProjectionMatrix(); place(); return [a, b];
}
const rep = makeReport({ tiles, index: () => index, subway: () => subway, parks: () => parkL, shot: reportShots, link: () => copyLink(viewLink(true), true), facing, hoursT, say: m => say(m) });
$('wrep').onclick = () => { const w = win; if (w && w.rep && w.S[w.i]) { stopDay(); rep.open(w, w.rep.v, w.rep.u, w.S[w.i]); } }; $('wshare').onclick = () => { if (!win) return; if (document.body.classList.contains('compact') || document.body.classList.contains('embed')) copyLink(); else lay.open('share'); };
let dayT = 0; const stopDay = () => { if (dayT) { cancelAnimationFrame(dayT); dayT = 0; $('wday').textContent = 'Play the day'; } };
$('wday').onclick = () => { if (dayT) return stopDay(); const t0 = performance.now(), run = () => { const k = (performance.now() - t0) / 16000; if (k > 1 || !win) return stopDay(); setHour(5 + 16 * k); $('hour').value = hour; dayT = requestAnimationFrame(run); }; $('wday').textContent = 'Stop'; dayT = requestAnimationFrame(run); };
$('wx').onclick = () => { const w = win; stopWin(); if (w) { goTo(w.t.x0 + w.r[16], w.t.y0 + w.r[17], { dist: Math.max(180, w.r[7] / 10 * 2.2), pitch: .42 }); show(w.t, w.b); } };
$('cv').onclick = () => { if (sel) openWindow(sel.t, sel.b, sel.at); };

/* ---------- search ---------- */
let SD = null, sres = [], si = -1;
const norm = s => ' ' + s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f'’.]/g, '').replace(/\bstreet\b/g, 'st').replace(/\bavenue\b/g, 'ave').replace(/\bwest\b/g, 'w').replace(/\beast\b/g, 'e').replace(/(\d+)(st|nd|rd|th)\b/g, '$1').replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
async function loadSearch() {
  if (SD) return; SD = []; $('res').innerHTML = '<p>Loading the directory</p>'; $('res').hidden = false; let d; try { d = await directory(); } catch { SD = null; $('res').innerHTML = '<p>The directory did not load. Check your connection and try again.</p>'; return; }
  for (const k of d.k) if (k[0]) SD.push([norm(k[0]), k[0], 'Park', k[1], k[2], Math.max(260, k[3] * 1.3), 9]);
  const seen = new Set(); for (const s of subway) if (!seen.has(s[0] + s[1])) { seen.add(s[0] + s[1]); SD.push([norm(s[0] + ' subway station'), s[0] + ' station', 'Subway, ' + s[1], s[2], s[3], 160, 7]); }
  for (const n in streets) { const l = streets[n], m = l[l.length >> 1]; SD.push([norm(n), nice(n), 'Street', m[0], m[1], 500, 8]); }
  for (const b of d.b) { if (b[0]) SD.push([norm(b[0]), b[0], b[1] || 'Building', b[2], b[3], Math.max(200, b[4] * 2.4), 6 + Math.min(3, b[4] / 100), b[5]]); if (b[1]) SD.push([norm(b[1]), b[1], 'Address', b[2], b[3], Math.max(180, b[4] * 2.4), 3, b[5]]); }
  for (const p of d.p) SD.push([norm(p[0]), p[0], CATN[index.cats[p[1]]], p[2], p[3], 130, 4, -1]); for (const m of d.m) SD.push([norm(m[0]), m[0], 'Statue or public art', m[1], m[2], 90, 5]);
  find();
}
function find() {
  const q = $('q').value.trim(); si = -1; if (!SD || q.length < 2) { $('res').hidden = true; return; } const n = norm(q), T = n.trim().split(' '), cx = rig.mode === 'street' ? rig.sx : rig.x, cy = rig.mode === 'street' ? rig.sy : rig.y, R = [];
  for (const r of SD) { if (!T.every(t => r[0].includes(t))) continue; let s = r[6]; if (r[0] === n) s += 14; else if (r[0].startsWith(n.trimEnd())) s += 7; for (const t of T) if (r[0].includes(' ' + t + ' ') || r[0].includes(' ' + t + 's ')) s += 2; s -= Math.hypot(r[3] - cx, r[4] - cy) / 2600; R.push([s, r]); }
  R.sort((a, b) => b[0] - a[0]); const seen = new Set(); sres = []; for (const [, r] of R) { const k = r[1] + '|' + r[2] + Math.round(r[3] / 40); if (seen.has(k)) continue; seen.add(k); sres.push(r); if (sres.length > 11) break; }
  $('res').innerHTML = sres.length ? sres.map((r, i) => `<button type="button" id="r${i}" data-i="${i}"><b>${esc(r[1])}</b><small>${esc(r[2])}</small></button>`).join('') : '<p>Nothing by that name. Try an address, a store or a park.</p>'; $('res').hidden = false;
}
const choose = i => { const r = sres[i]; if (!r) return; $('res').hidden = true; $('q').value = r[1]; $('q').blur(); closeCard(); goTo(r[3], r[4], { dist: r[5], pitch: r[5] < 170 ? .5 : .6 }); pin = [r[1], r[3], r[4], performance.now()]; if (r[7]) openCard(r); };
// find the searched building or store in the loaded tiles and open its card
function openCard(r) {
  const t = tileAt(r[3], r[4]); if (!t || !t.b) return; let b = -1, st;
  if (r[7] > 0) b = t.b.findIndex(q => q[0] === r[7]);
  else { let best = 60; for (const s of t.s || []) if (s[0] === r[1]) { const d = Math.hypot(t.x0 + s[2] / 10 - r[3], t.y0 + s[3] / 10 - r[4]); if (d < best) { best = d; b = s[6]; st = s; } } if (b < 0) { const v = (t.v || []).find(s => s[0] === r[1]); if (v) b = v[2]; } }
  if (b >= 0 && r[7] > 0) { const q = t.b[b]; t.b.forEach((p, i) => { if (p[2] && p[2] === q[2] && p[1] === q[1] && p[19] > t.b[b][19] + 50) b = i; }); }
  if (b >= 0) show(t, b, st && st[0]);
}
$('q').addEventListener('focus', loadSearch); $('q').addEventListener('input', find); $('res').addEventListener('click', e => { const b = e.target.closest('button'); b && choose(+b.dataset.i); });
$('q').addEventListener('focus', () => { if (look === 'soft') setLook(''); }); $('q').addEventListener('blur', () => { if (rig.mode === 'street' && !look && !touch) setLook('soft'); });
$('q').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); choose(Math.max(0, si)); } else if (e.key === 'Escape') { $('res').hidden = true; $('q').blur(); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); si = clamp(si + (e.key === 'ArrowDown' ? 1 : -1), 0, sres.length - 1); $('res').querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === si)); } });
document.addEventListener('pointerdown', e => { if (!e.target.closest('#find')) $('res').hidden = true; });

/* ---------- HUD ---------- */
const nice = n => n.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/\bSt$/, 'St').trim();
let pin = null, sayT = 0; const say = m => { $('say').textContent = m; $('say').classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => $('say').classList.remove('on'), 4200); };
function hud() {
  const st = rig.mode === 'street', x = st ? rig.sx : rig.x, y = st ? rig.sy : rig.y, a = (st ? above() < 260 : rig.dist < 1400) ? nearestStreets(x, y).filter(s => s[1] < 170) : [], m = a[0], c = m && a.find(s => s !== m && Math.abs(Math.sin(s[2] - m[2])) > .5);
  $('s1').textContent = m ? nice(m[0]) : ''; $('s2').textContent = c ? nice(c[0]) : ''; $('s1').hidden = !m; $('s2').hidden = !c;
  walkText(); if (touch) { document.body.classList.toggle('flying', rig.fly); const f = rig.fly ? 'Land' : 'Fly'; if ($('flyb').textContent !== f) $('flyb').textContent = f; } $('needle').style.transform = `rotate(${-rig.yaw}rad)`;
}
const LB = $('labels'), LE = [];
function buildLabels() { for (const l of labels) { const d = document.createElement('button'); d.type = 'button'; d.tabIndex = -1; d.className = l[4] ? 'hood' : 'mark'; d.textContent = l[0]; d.onclick = () => goTo(l[1], l[2], l[4] ? { dist: 1100, pitch: .55 } : { dist: Math.max(260, l[3] * 2.3), pitch: .42 }); LB.append(d); LE.push([d, l]); } const p = document.createElement('div'); p.className = 'pin'; LB.append(p); LE.pin = p; }
const pv = new THREE.Vector3();
function labelsStep() {
  const st = rig.mode === 'street' && above() < 90, used = []; const put = (el, x, h, y, show) => { if (show) { pv.set(x, h, -y).project(cam); show = pv.z < 1 && Math.abs(pv.x) < .97 && Math.abs(pv.y) < .95; } if (!show) { if (el._o !== 0) { el.style.opacity = 0; el.style.visibility = 'hidden'; el._o = 0; } return; } const X = (pv.x + 1) / 2 * innerWidth, Y = (1 - pv.y) / 2 * innerHeight; if (el !== LE.pin) { const w = el._w || (el._w = el.offsetWidth || 90); for (const u of used) if (Math.abs(u[0] - X) < (u[2] + w) / 2 + 8 && Math.abs(u[1] - Y) < 26) { el.style.opacity = 0; el.style.visibility = 'hidden'; el._o = 0; return; } used.push([X, Y, w]); } el.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,-100%)`; if (el._o !== 1) { el.style.opacity = 1; el.style.visibility = 'visible'; el._o = 1; } };
  for (const [d, l] of LE) { const D = Math.hypot(l[1] - cam.position.x, l[2] + cam.position.z, cam.position.y); put(d, l[1], height(l[1], l[2]) + l[3] + (l[4] ? 40 : 14), l[2], showLabels && !st && (l[4] ? D < 9000 && D > 900 : D < 3600)); }
  if (pin) { const D = Math.hypot(pin[1] - cam.position.x, pin[2] + cam.position.z); LE.pin.textContent = pin[0]; put(LE.pin, pin[1], height(pin[1], pin[2]) + clamp(D * .08, 7, 60), pin[2], performance.now() - pin[3] < 16000); }
}
let tipT = 0;
function tip() { const el = $('tip'); if (look === 'lock') hoverAt = [innerWidth / 2, innerHeight / 2]; if (!hoverAt || ptr.size || rig.tw || touch) { el.hidden = true; return; } const s = storeHit(...hoverAt); if (s && s.d < 120) { const h = hit(...hoverAt, 140); if (!h || h.d > s.d - .6) { { const k = index.cats[s.l[1][1]]; el.textContent = s.l[1][0] ? s.l[1][0] + ', ' + CATN[k].toLowerCase() : k === 'vacant' ? 'Empty storefront at the end of 2025' : 'Shop, name not confirmed'; } el.style.transform = `translate(${Math.min(hoverAt[0] + 14, innerWidth - 260)}px,${hoverAt[1] + 16}px)`; el.hidden = false; cv.style.cursor = 'pointer'; return; } } el.hidden = true; cv.style.cursor = ''; }

let showLabels = true;
$('walk').onclick = () => touch && rig.mode === 'street' ? above() > 12 ? toMap() : leaveStreet() : aloft() ? land() : leaveStreet();
$('drive').onclick = () => rig.cruise ? stopCruise() : startCruise();
$('north').onclick = () => { if (rig.mode === 'street') rig.yaw = 0; else tween({ yaw: 0 }, 500); };
$('hour').oninput = e => setHour(+e.target.value);
$('lab').onclick = e => { showLabels = !showLabels; e.currentTarget.setAttribute('aria-pressed', showLabels); };
$('car').onclick = e => { traffic = !traffic; e.currentTarget.setAttribute('aria-pressed', traffic); };
$('about2').onclick = () => $('about').click(); $('morb').onclick = () => { const o = document.body.classList.toggle('more'); $('morb').setAttribute('aria-expanded', o); };
$('sb').onclick = () => { document.body.classList.add('find'); $('q').focus(); }; $('q').addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== $('q')) document.body.classList.remove('find'); }, 250));
cv.addEventListener('pointerdown', () => document.body.classList.remove('more'));
$('about').onclick = () => { freeMouse(); $('info').showModal(); }; $('infox').onclick = () => $('info').close();
$('zi').onclick = () => rig.mode === 'street' ? rig.fly ? dolly(240) : walkBy(8) : zoom(.6, innerWidth / 2, innerHeight / 2); $('zo').onclick = () => rig.mode === 'street' ? rig.fly ? dolly(-240) : leaveStreet() : zoom(1.6, innerWidth / 2, innerHeight / 2);
const LLG = (lo, la) => [(lo + 73.979241) * 84330, (la - 40.770524) * 111045];
function jumps() {
  const J_ = { 'Take the tour': () => tour.start(), 'Times Square': () => { setHour(20); $('hour').value = 20; street(-73.98548, 40.75802, 29 + 180); }, 'Wall Street': () => street(-74.00985, 40.70722, 300), 'Central Park': () => goTo(...LLG(-73.9685, 40.7790), { dist: 1900, pitch: .42, yaw: .5 }), 'Brooklyn Bridge': () => goTo(...LLG(-73.9985, 40.7072), { dist: 900, pitch: .24, yaw: -.75 }), 'High Line': () => highLine(-2060, -1899, 1.95), 'Hudson Yards': () => goTo(-1985, -1830, { dist: 300, pitch: .4, yaw: 2.3 }), 'Harlem, 125th St': () => street(-73.9500, 40.80985, 119), 'Whole island': () => goTo(HOME.x, HOME.y, HOME) };
  $('go').innerHTML = Object.keys(J_).map(k => `<button type="button">${k}</button>`).join(''); [...$('go').children].forEach(b => b.onclick = () => { closeCard(); J_[b.textContent](); });
}
// Stand on the park itself. On a cold start the deck may still be loading: then wait at that spot and step up once it is there.
const WT = ['-5_-7', '-5_-6', '-5_-5', '-4_-5', '-4_-4', '-5_-4']; let deckGoal = null; // the tiles it runs through
function highLine(x, y, yaw) { if (rig.mode === 'street') toMap(true); west.load(); if (!west.ready) say('Loading the High Line'); enterStreet(x, y, yaw, 1); deckGoal = [x, y]; }
function toDeck() {
  if (!deckGoal || rig.tw || !west.ready) return; const [x, y] = deckGoal, d = west.deckAt(x, y); deckGoal = null;
  if (rig.mode === 'street' && !rig.fly && d > rig.z + 1 && Math.hypot(rig.sx - x, rig.sy - y) < 25) { rig.sx = x; rig.sy = y; rig.z = d; rig.eye = d + 1.72; rig.vz = 0; rig.air = false; lastPool = null; shadowDirty = true; }
}
function street(lo, la, deg) { const [x, y] = LLG(lo, la); if (rig.mode === 'street') toMap(true); enterStreet(x, y, deg * Math.PI / 180); }

/* ---------- the guided tour ---------- */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const tour = makeTour({
  $, rig, calm, tallF, tiles, wx, lay, setHour, closeCard, stopWin, show, openWindow, floorsOf, height, sleep,
  settle: async (ms, ts) => { await sleep(ms); for (let i = 0; ts && i < 30 && !(tsq && crowd.ready !== false); i++) await sleep(120); for (let i = 0; i < 3; i++) await new Promise(r => requestAnimationFrame(r)); },
  toFly(end) { if (rig.mode === 'street') toMap(true); rig.tw = null; rig.map = !end; if (end) toFlight(); else freeMouse(); wxShow(); },
  stand(x, y, yaw, deck) { rig.tw = null; const z = deck && west.deckAt(x, y) || height(x, y); Object.assign(rig, { sx: x, sy: y, yaw, spitch: deck ? 0 : .06, z, eye: z + 1.72, vz: 0, vx: 0, vy: 0, fly: false, air: false, sprint: false }); lastPool = null; shadowDirty = true; if (rig.mode !== 'street') setMode('street'); setLook(''); },
  stroll(d) { step(Math.sin(rig.yaw) * d, Math.cos(rig.yaw) * d); },
  onDeck(x, y) { west.load(); return west.ready && west.deckAt(x, y) > 0; }
});

/* ---------- main loop ---------- */
const dbg = { pause: false };
const boats = makeBoats(scene, calm);
const crowd = makeCrowd(scene, movers, touch, height, isSolid, west); let tsq = null;
let last = performance.now(), fr = 0, frT = last, k250 = 0;
// Keep it smooth on any machine: drop to plain screen resolution first, then the mirror in the water, soft shading and edge smoothing, and only then go below screen resolution. Climb back when there is room.
let ql = 0, qUp = 0, qLock = 9;
function ease(f, now) {
  const mx = Math.min(devicePixelRatio || 1, touch ? 1.5 : 1.75), q = d => { ql += d; post.water = ql < 1; post.quality = ql < 2 ? 2 : 1; post.ao = ql < 2; post.msaa = ql < 3 ? 4 : 2; };
  if (f < 26) { if (dpr > 1.01) dpr = Math.max(1, dpr * .82), size(); else if (post && ql < 3) { if (now - qUp < 9000) qLock = ql + 1; q(1); } else if (dpr > .7) dpr = Math.max(.7, dpr * .82), size(); }
  else if (f > 55) { if (dpr < Math.min(1, mx)) dpr = Math.min(1, dpr * 1.12), size(); else if (post && ql > 0 && ql - 1 !== qLock - 1) { q(-1); qUp = now; } else if (dpr < mx && !ql) dpr = Math.min(mx, dpr * 1.12), size(); }
}
function frame(now, force) {
  force === true || requestAnimationFrame(frame); const real = clamp((now - last) / 1000, 0, .4), dt = Math.min(.06, real); last = now; if (document.hidden || dbg.stop && force !== true) return;
  if (!opened) { fr = 0; frT = now; if (now < coverT) return; coverT = Infinity; setTimeout(() => { coverT = performance.now() + 1200; }); } // the loading screen covers the city: draw rarely, so the time goes to loading
  if (++fr && now - frT > 2500 && !dbg.lock) { const f = fr * 1000 / (now - frT); fr = 0; frT = now; ease(f, now); } // before drawing: a resize clears the picture
  U.time.value = calm ? 0 : now / 1000; tour.step(real); move(dt, real); place();
  if (rig.mode === 'fly') { const n = clamp(rig.dist * .03, .5, 40); if (Math.abs(n / cam.near - 1) > .15) { cam.near = n; cam.far = 45000; cam.updateProjectionMatrix(); } }
  const agl = cam.position.y - height(cam.position.x, -cam.position.z), st = rig.mode === 'street';
  if (st) { let n = agl > 6 ? .6 : .2; if (agl > 60) { let top = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const t = tileAt(cam.position.x + i * TS, -cam.position.z + j * TS); if (t) top = Math.max(top, t.top || 0); } n = clamp((cam.position.y - top) * .25, .6, 40); } if (Math.abs(n / cam.near - 1) > .15) { cam.near = n; cam.far = 45000; cam.updateProjectionMatrix(); } }
  scene.fog.density = st && agl < 500 ? lerp(.00016, .000075, agl / 500) : lerp(.000075, .000028, clamp(cam.position.y / 5000, 0, 1)); scene.fog.density *= wx.S.fog; wx.step(cam, cv.height); boats.step(dt, cam.position, U.time.value);
  if (win && stopWin.at && Math.hypot(rig.sx - stopWin.at[0], rig.sy - stopWin.at[1], rig.eye - stopWin.at[2]) > 2.5) stopWin(); // walked off
  if (now - k250 > 220) { k250 = now; stream(); hud(); tip(); lay.fresh(); if (west.step(cam.position.x, -cam.position.z, WT.every(k => tiles.has(k)))) shadowDirty = true; toDeck(); }
  const low = around(), rr = clamp(agl * 1.5, 42, 130), day = low && agl < 130 && U.night.value < .6; movers.begin(); movers.reach = day ? rr * 1.35 : 0; carsStep(dt, cam.position.x, -cam.position.z, low); crowd.step(dt, cam, traffic && low && agl < 120, nearStores, st && agl < 4, calm); movers.end();
  if (!dbg.pause) { dirOf(rig.yaw, 0, tmp); movers.render(cam, day, cam.position.x + tmp.x * rr * .6, cam.position.y - agl, cam.position.z + tmp.z * rr * .6, rr); }
  if (tsq) tsq.update(cam.position.x, cam.position.z); shadows();
  if (!dbg.pause) draw(); labelsStep();
}
function draw() {
  if (!post) return renderer.render(scene, cam);
  const d = scene.fog.density; scene.fog.density = 0; post.render(scene, cam, { dens: d, bloom: lerp(.10, .22, U.night.value), low: U.night.value * .5 }); scene.fog.density = d;
}
async function start() {
  setHour(hour); $('hour').value = hour; setMode('fly'); readLink(); jumps(); const ix = J('index.json'); ix.catch(() => {});
  const spot = goal && await Promise.race([spotOf(goal).catch(() => null), sleep(6000)]); if (spot) { first = { x: spot[0], y: spot[1], R: spot[2], hold: 1, say: spot[3] || 'Opening the link' }; Object.assign(rig, { x: spot[0], y: spot[1], dist: 900 * tallF(), pitch: .42 }); }
  rig.map || toFlight(); index = await ix; roofSet = new Set(index.roofs.map(r => r.join('_')));
  for (const k in index.bytes) { const [a, b] = k.split('_').map(Number); totalB += index.bytes[k]; queue.push({ t: 'block', id: a * 3 + '_' + b * 3, url: new URL('data/b/' + k + '.json', location.href).href, bytes: index.bytes[k], cx: (a + .5) * 3 * TS, cy: (b + .5) * 3 * TS }); }
  blocks = [...queue]; blocksAll = queue.length; requestAnimationFrame(frame); pump(); if (spot) { progress(); arrived(...spot).then(() => { first.hold = 0; progress(); }); }
  const later = spot ? arrived(...spot) : shown; // the buildings come first, then the wall photos, the logos and Times Square
  later.then(() => loadGround(touch)).catch(e => console.warn('Street textures did not load: ' + e.message));
  later.then(() => loadWalls(touch)).catch(e => console.warn('Wall photos did not load: ' + e.message));
  (spot ? later : Promise.resolve()).then(() => wide.load()).then(() => { shadowDirty = true; dropShores = true; for (const t of tiles.values()) if (!t.core && t.shorem) t.shorem.visible = false; }).catch(e => console.warn('The photos of the surroundings did not load: ' + e.message));
  later.then(loadLogos).catch(e => console.warn('The shop logos did not load: ' + e.message));
  later.then(() => timesSquare(scene, touch, calm)).then(t => { tsq = t; crowd.plaza = t.D.q; }).catch(e => console.warn('Times Square screens did not load: ' + e.message));
  let br, big;[streets, roads, subway, labels, br, big] = await Promise.all(['streets.json', 'roads.json', 'subway.json', 'labels.json', 'bridges.json', 'big.json'].map(J)); indexStreets(); buildLabels();
  if (goal && !goal.layer && !goal.owner && !goal.list) { if (spot) arrived(...spot).then(toGoal); else if (goal.view) { const o = setInterval(() => { if (opened) { clearInterval(o); toGoal(); } }, 200); } }
  const w = setInterval(() => { if (blocksDone >= blocksAll) { clearInterval(w); if (first) first.hold = 0; buildBridges(br, big); shadowDirty = true; toGoal(); if (win && win.early && win.ready && !win.busy) report(); if (/[?&]tour/.test(location.search)) tour.start(); else if (!touch) legend(true); } }, 200);
}
window.__m = { tour, frame, ease, boats, wide, wx, lay, viewLink, openWindow, views, get win() { return win; }, post, life, west, dbg, rig, hit, storeHit, tiles, cam, enterStreet, goTo, setHour, renderer, startCruise, show, crowd, get tsq() { return tsq; }, CAR, fleet, movers, U, get look() { return look; }, setMap, above, floorAt, roofAt, get done() { return blocksDone >= blocksAll; }, street, height };
start().catch(e => { console.error(e); fail(location.protocol === 'file:' ? 'Open this through a web server. Browsers block the data files when the page is opened straight from disk.' : 'The map data did not load (' + e.message + '). Reload to try again.'); });
