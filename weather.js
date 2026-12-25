// Season and sky: summer, fall or winter; clear, cloudy, rain or snow; or whatever New York has right now.
import * as THREE from './lib/three.module.js';
import { U } from './materials.js';

const SKY = { clear: { cloud: 0, fog: 1 }, cloudy: { cloud: .82, fog: 1.25 }, rain: { cloud: 1, fog: 3.6, wet: 1 }, snow: { cloud: .93, fog: 6.5, snow: 1 } }, SEASON = { summer: 1, fall: 2, winter: 3 };

export function makeWeather({ scene, post, touch, calm, relight, leaf }) {
  const S = { season: 'summer', sky: 'clear', fog: 1 };
  // drops and flakes live in a box that moves with the camera and wraps around, so there are always enough nearby
  const u = { time: U.time, night: U.night, box: { value: new THREE.Vector3(34, 26, 34) }, hz: U.horizon };
  const wrap = 'vec3 at(vec3 s,vec3 v){vec3 b=box;return cameraPosition+mod(s*b+v*time-cameraPosition,b)-b*.5;}';
  const nR = touch ? 1500 : 5200, nS = touch ? 2600 : 9000;
  const rain = (() => {
    const P = new Float32Array(nR * 6), E = new Float32Array(nR * 2); for (let i = 0; i < nR; i++) { const a = [Math.random(), Math.random(), Math.random()]; P.set(a, i * 6); P.set(a, i * 6 + 3); E[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('e', new THREE.BufferAttribute(E, 1));
    const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: `attribute float e;uniform vec3 box;uniform float time;varying float a;${wrap}
      void main(){vec3 v=vec3(1.4+position.x,-8.6-position.y*2.,.6);vec3 p=at(position,v)+normalize(v)*e*.42;vec4 c=viewMatrix*vec4(p,1.);float d=-c.z;a=smoothstep(.5,2.5,d)*(1.-smoothstep(9.,17.,d))*(1.-e*.7);gl_Position=projectionMatrix*c;}`, fragmentShader: 'varying float a;uniform vec3 hz;uniform float night;void main(){gl_FragColor=vec4(mix(hz*1.25+.05,vec3(.42,.38,.34),night*.8),a*.34);}' })); return m;
  })();
  const snow = (() => {
    const P = new Float32Array(nS * 3); for (let i = 0; i < P.length; i++) P[i] = Math.random();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    return new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...u, box: { value: new THREE.Vector3(23, 17, 23) }, px: { value: 1 } }, transparent: true, depthWrite: false, vertexShader: `uniform vec3 box;uniform float time,px;varying float a;${wrap}
      void main(){vec3 s=position;vec3 p=at(s,vec3(.55,-1.05-s.x*.55,.35));p.xz+=vec2(sin(time*(.8+s.y)+s.z*40.),cos(time*(.7+s.x)+s.y*40.))*.22;vec4 c=viewMatrix*vec4(p,1.);float d=-c.z;a=smoothstep(.4,1.6,d)*(1.-smoothstep(8.,11.5,d));gl_Position=projectionMatrix*c;gl_PointSize=max(1.,px*(.020+.022*s.x)/max(d,.1));}`, fragmentShader: 'varying float a;uniform float night;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(vec3(.92,.95,1.),vec3(.40,.38,.38),night*.7),a*.9*smoothstep(.5,.2,r));}' }));
  })();
  const drops = [rain, snow]; for (const m of drops) { m.frustumCulled = false; m.visible = false; m.renderOrder = 20; scene.add(m); }
  // edges softened with coverage leave gaps in alpha, and alpha says how wet a pixel is. Use hard edges while it rains.
  const hard = on => scene.traverse(o => { for (const m of [].concat(o.material || [])) if (m.alphaToCoverage || m.userData.a2c) { m.userData.a2c = 1; if (m.alphaToCoverage === on) { m.alphaToCoverage = !on; m.needsUpdate = true; } } });
  function set(season, sky) {
    if (SEASON[season]) S.season = season; if (SKY[sky]) S.sky = sky; const k = SKY[S.sky];
    U.season.value = SEASON[S.season]; U.cloud.value = k.cloud; U.wet.value = k.wet || 0; U.snow.value = k.snow || 0; S.fog = k.fog;
    rain.visible = rain.userData.on = !!k.wet; snow.visible = snow.userData.on = !!k.snow; if (post) { post.wet = k.wet || 0; hard(!!k.wet); } relight();
  }
  function step(cam, h, y) { if (rain.visible || snow.visible) { snow.material.uniforms.px.value = h / Math.tan(cam.fov * Math.PI / 360) / 2; } }
  async function now() { // New York's clock and the last reading at Central Park
    const f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', month: 'numeric', hourCycle: 'h23' }).formatToParts(new Date()), g = t => +f.find(p => p.type === t).value, mo = g('month'), hour = g('hour') + g('minute') / 60;
    let text = '', temp = null; try { const r = await fetch('https://api.weather.gov/stations/KNYC/observations/latest'); if (r.ok) { const p = (await r.json()).properties; text = p.textDescription || ''; temp = p.temperature && p.temperature.value; } } catch { }
    set(mo < 4 || mo === 12 ? 'winter' : mo > 9 ? 'fall' : 'summer', /snow|flurr|sleet|ice/i.test(text) ? 'snow' : /rain|drizzle|shower|thunder/i.test(text) ? 'rain' : /overcast|mostly cloudy|^cloudy|fog|mist/i.test(text) ? 'cloudy' : 'clear');
    return { hour, text, temp: temp === null || temp === undefined ? null : Math.round(temp * 1.8 + 32) };
  }
  return { S, set, step, now, drops };
}
