// A guided flight in eight stops: where to look, and what the map can do for you there.
const LL = (lo, la) => [(lo + 73.979241) * 84330, (la - 40.770524) * 111045];
const F = (lo, la, dist, yaw, pitch) => { const [x, y] = LL(lo, la); return { x, y, dist, yaw, pitch }; };
const STOPS = [
  { t: 'Manhattan, building by building', p: 'Every building on the island stands where the city surveyed it, at its measured height. Fly anywhere, or drop to any street.', ms: 11000, hour: [18.7, 19.1], fly: [{ x: -2000, y: -5000, dist: 5200, yaw: .62, pitch: .10 }, { x: -1650, y: -4450, dist: 3500, yaw: .44, pitch: .125 }] },
  { t: 'Streets with the real shops on them', p: '31,000 storefronts carry the name the city and state records give them, with their own logo for about 450 brands.', ms: 11000, hour: [20.6, 20.6], walk: [-73.98548, 40.75802, 209, 1.5] },
  { t: 'A file on every building', p: 'Owner, last sale, taxes, violations, permits and an average rent estimate. Tap any building to open it.', ms: 12000, hour: [10.2, 10.6], fly: [{ x: -2490, y: -7199, dist: 640, yaw: -.55, pitch: .30, up: 60 }, { x: -2490, y: -7199, dist: 470, yaw: .15, pitch: .26, up: 60 }], card: ['-5_-15', /^The Crest$/] },
  { t: 'Stand at the window before you visit', p: 'Pick a floor and look out. It works out the hours of direct sun for that window in winter, spring and summer.', ms: 14000, hour: [6.4, 19.6], window: ['0_1', /^The San Remo$/, .8] },
  { t: 'Color the city by what you care about', p: 'Rent, open violations, age, years since a sale, unused building rights, empty storefronts. Filter to what fits.', ms: 11000, hour: [13.5, 13.5], fly: [F(-73.9840, 40.7270, 3300, .35, .72), F(-73.9835, 40.7330, 2500, .62, .62)], layer: 'rent' },
  { t: 'Every park, down to the paths', p: 'The High Line, Central Park and the rest are here, with the city’s own tree census planted street by street.', ms: 10000, hour: [17.4, 17.7], deck: [-2060, -1899, 1.95, 1.3] },
  { t: 'Any season, any weather, any hour', p: 'Fall color in Central Park, snow on Broadway, or the weather outside right now.', ms: 10000, hour: [16.2, 16.7], wx: ['fall', 'clear'], fly: [F(-73.9725, 40.7745, 1500, 2.95, .17), F(-73.9735, 40.7725, 1050, 3.12, .15)] },
  { t: 'It is all yours to explore', p: 'Search an address, save buildings to compare, or send someone a link to the exact spot you are looking at.', ms: 14000, hour: [20.3, 20.6], fly: [{ x: -2500, y: -6600, dist: 2600, yaw: .30, pitch: .10 }, { x: -2350, y: -6200, dist: 1750, yaw: .08, pitch: .125 }], last: 1 }
];
export function makeTour(A) {
  const { $, rig, calm } = A; let i = -1, t = 0, on = false, wait = 0, tok = 0, held = false, was = null; const el = $('tour');
  const smooth = k => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k, find = (k, re) => { const q = A.tiles.get(k), b = q && q.b ? q.b.findIndex(r => r[0] && re.test(r[1] || '')) : -1; return b < 0 ? null : [q, b]; };
  function clean() { A.closeCard(); A.stopWin(); if (A.lay.on) A.lay.off(); }
  function put(s, k) { // the camera at k (0 to 1) of a stop
    if (s.fly) { const [a, b] = s.fly, e = mix(k, smooth(k), .6); for (const q of ['x', 'y', 'yaw', 'pitch']) rig[q] = mix(a[q], b[q], e); rig.dist = Math.exp(mix(Math.log(a.dist), Math.log(b.dist), e)) * (s.card ? 1 : (A.tallF() - 1) * .6 + 1); rig.tw = null; rig.gy = s.gy === undefined ? s.gy = A.height(rig.x, rig.y) + (a.up || 0) : s.gy; }
    if (s.hour && Math.abs(s.hour[1] - s.hour[0]) > .01) { const h = mix(s.hour[0], s.hour[1], s.window ? smooth(k) : k); if (Math.abs(h - s.h) > (s.window ? .04 : .12)) { s.h = h; A.setHour(h); } }
  }
  async function go(n) {
    if (n >= STOPS.length) return stop(); if (n < 0) n = 0; const me = ++tok, s = STOPS[i = n]; wait = 1; t = 0; el.classList.add('dark'); await A.sleep(calm ? 30 : 420); if (me !== tok) return;
    clean(); if (s.wx) A.wx.set(...s.wx); else if (A.wx.S.season !== 'summer' || A.wx.S.sky !== 'clear') A.wx.set('summer', 'clear'); A.setHour(s.h = s.hour[0]); $('hour').value = s.h; A.toFly();
    if (s.fly) put(s, 0);
    if (s.walk) { const [x, y] = LL(s.walk[0], s.walk[1]); A.stand(x, y, s.walk[2] * Math.PI / 180); }
    if (s.deck) { A.stand(s.deck[0], s.deck[1], s.deck[2], true); for (let k = 0; k < 40 && !A.onDeck(s.deck[0], s.deck[1]); k++) await A.sleep(120); if (me !== tok) return; A.stand(s.deck[0], s.deck[1], s.deck[2], true); }
    if (s.window) { const w = find(s.window[0], s.window[1]); if (w) { await A.openWindow(w[0], w[1], { f: Math.max(2, Math.round(A.floorsOf(w[0].b[w[1]]) * s.window[2])) }); for (let k = 0; k < 40 && rig.tw; k++) await A.sleep(80); } if (me !== tok) return; }
    if (s.layer) A.lay.setLayer(s.layer);
    $('tourt').textContent = s.t; $('tourp').textContent = s.p; $('tourb').hidden = !i; $('tourn').textContent = s.last ? 'Start exploring' : 'Next'; $('tourx').hidden = !!s.last; [...$('tourk').children].forEach((e, k) => e.className = k < i ? 'on' : k === i ? 'now' : '');
    await A.settle(calm ? 200 : 700, !!s.walk); if (me !== tok) return; el.classList.remove('dark'); wait = 0;
  }
  function start(n = 0) { if (on) return; on = true; was = { hour: +$('hour').value, wx: { ...A.wx.S } }; held = false; document.body.classList.add('tour'); el.hidden = false; $('tourk').innerHTML = STOPS.map(() => '<i></i>').join(''); go(n); $('tourn').focus({ preventScroll: true }); }
  function stop() { if (!on) return; on = false; tok++; const night = STOPS[i] && STOPS[i].last; clean(); el.classList.remove('dark'); el.hidden = true; document.body.classList.remove('tour'); if (!night) { A.wx.set(was.wx.season, was.wx.sky); A.setHour(was.hour); $('hour').value = was.hour; } A.toFly(true); }
  $('tourn').onclick = () => go(i + 1); $('tourb').onclick = () => go(i - 1); $('tourx').onclick = stop;
  el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') stop(); else if (e.key === 'ArrowRight') go(i + 1); else if (e.key === 'ArrowLeft') go(i - 1); });
  addEventListener('keydown', e => { if (on && !el.contains(e.target)) { if (e.key === 'Escape') stop(); if (['ArrowRight', 'ArrowLeft', ' ', 'w', 'a', 's', 'd', 'm', 'e'].includes(e.key)) { e.stopImmediatePropagation(); if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1); } } }, true);
  return {
    start, stop, go, get on() { return on; }, get i() { return i; }, STOPS, get wait() { return wait; },
    step(dt) {
      if (!on || wait) return; const s = STOPS[i]; t += dt * 1000; const k = Math.min(1, t / s.ms); put(s, k);
      const w = s.walk || s.deck; if (w && !calm) A.stroll(w[3] * dt * Math.min(1, t / 1200));
      if (s.card && !s.shown && k > .16) { s.shown = 1; const c = find(s.card[0], s.card[1]); if (c) A.show(...c); }
      const bar = $('tourk').children[i]; if (bar) bar.style.setProperty('--k', k);
      if (k >= 1 && !s.last) { s.shown = 0; go(i + 1); }
    }
  };
}
