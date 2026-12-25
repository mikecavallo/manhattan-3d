// Color the city by a fact, filter it, list what matches, follow an owner, keep a shortlist, share a link.
import { record } from './records.js';
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const NOW = new Date().getFullYear(), usd = v => '$' + Math.round(v).toLocaleString('en-US'), num = v => Math.round(v).toLocaleString('en-US');
const WARM = ['#fff0b8', '#fdb863', '#f1662a', '#bd1226', '#6b0220'], COOL = ['#d9f2e6', '#86cfc9', '#3a9fc0', '#2566ae', '#1c2f7d'];
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const ramp = (R, t) => { t = clamp(t, 0, 1) * (R.length - 1); const i = Math.min(R.length - 2, t | 0), a = rgb(R[i]), b = rgb(R[i + 1]); return a.map((v, k) => lin(v + (b[k] - v) * (t - i))); };
// v: value of building i (0 or less means no data). lo..hi is the color range, and also the range of the two sliders.
const LAY = [
  { id: 'rent', n: 'Average rent tenants pay', about: 'Our estimate for rental buildings, all apartments in the building averaged, long-time tenants included. Empty apartments usually ask more.', v: (c, i) => c.e[i] * 10, lo: 1000, hi: 5500, st: 100, f: v => usd(v) + ' a month', R: WARM, sort: 1 },
  { id: 'viol', n: 'Hazardous violations open', about: 'Open class B and C housing violations from the city’s housing department.', v: (c, i) => c.hz[i] < 0 ? 0 : c.hz[i], lo: 1, hi: 60, st: 1, f: v => num(v) + (v === 1 ? ' violation' : ' violations'), R: WARM, sort: -1 },
  { id: 'air', n: 'Unused building rights', about: 'Floor area the lot’s zoning allows beyond what stands there, per lot. City, state and park land is left out. Height limits, landmark rules and bonuses can change it.', v: (c, i) => c.fl[i] & 128 ? 0 : c.al[i] * 100, lo: 1000, hi: 100000, log: 1, f: v => num(v) + ' sq ft', R: COOL, sort: -1 },
  { id: 'held', n: 'Years since the last sale', about: 'Whole-building sales on record. Condominiums, co-ops and buildings with no recorded price are left out.', v: (c, i) => c.sy[i] ? Math.max(.5, NOW - 1900 - c.sy[i]) : 0, lo: .5, hi: 23, st: .5, f: v => v < 1 ? 'Sold this year' : num(v) + (v === 1 ? ' year' : ' years'), R: COOL, sort: -1 },
  { id: 'year', n: 'Year built', about: 'From the city’s property file. Older dates are often rounded.', v: (c, i, b) => b[4] || 0, lo: 1850, hi: NOW, st: 1, f: v => String(Math.round(v)), R: COOL, sort: -1 },
  { id: 'vac', n: 'Empty storefronts', about: 'Storefronts reported empty to the city at the end of 2025.', v: (c, i, b, t) => t.vacN[i], lo: 1, hi: 4, st: 1, f: v => num(v) + ' empty', R: WARM, sort: -1 },
  { id: 'shed', n: 'Sidewalk sheds, years standing', about: 'Buildings with an active sidewalk shed permit, and how long permits have run without a break.', v: (c, i, b, t, S) => { const s = S && S[b[0]]; return s ? Math.max(.1, NOW + new Date().getMonth() / 12 - Math.floor(s[0] / 100) - (s[0] % 100 - 1) / 12) : 0; }, lo: .1, hi: 8, st: .1, f: v => v < 1 ? 'under a year' : v.toFixed(1) + ' years', R: WARM, sort: -1 },
  { id: 'nrg', n: 'Energy score', about: 'The city’s 1 to 100 score for large buildings. 85 and up is an A.', v: (c, i) => c.es[i], lo: 1, hi: 100, st: 1, f: v => num(v) + ' of 100', R: COOL, sort: -1 }
];
const CHIP = [['Rent stabilized', (c, i) => c.fl[i] & 1], ['Rentals only', (c, i) => c.fl[i] & 2], ['No hazardous violations', (c, i) => c.hz[i] <= 0]];

export function makeLayers({ tiles, U, index, goTo, show, rig, say, life, link, picture, listing }) {
  let D = null, load = null, cur = null, lo = 0, hi = 1, chips = new Set(), folio = 0, rows = [];
  const get = () => load ||= fetch('data/layers.json').then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(d => { D = d; return d; }).catch(e => { load = null; throw e; });
  const nameOf = (t, i) => { const b = t.b[i]; return b[1] || b[2] || 'Building ' + b[0]; }, T = () => [...tiles.values()].filter(t => t.b);
  const vac = t => { if (t.vacN) return; const n = t.vacN = new Uint8Array(t.b.length), V = index().cats.indexOf('vacant'); for (const s of t.s || []) if (s[1] === V && s[6] >= 0) n[s[6]]++; for (const s of t.v || []) if (s[1] === V) n[s[2]]++; };
  const pos = (L, v) => L.log ? Math.log(v / L.lo) / Math.log(L.hi / L.lo) : (v - L.lo) / (L.hi - L.lo), at = (L, p) => L.log ? L.lo * (L.hi / L.lo) ** p : L.lo + (L.hi - L.lo) * p;
  const snap = (L, p) => { const v = at(L, p); return L.log ? +v.toPrecision(2) : Math.round(v / L.st) * L.st; };
  let base = null;
  function paint() { // write one color per building into the tile's data texture
    const L = cur; rows = []; const vlo = L && snap(L, lo), vhi = L && snap(L, hi), sheds = life.sheds();
    for (const t of T()) {
      const c = D.t[t.k], tx = t.mat.userData.u.tData.value, a = tx.image.data; if (L) vac(t);
      for (let i = 0; i < t.b.length; i++) {
        let col = null, v = 0; if (folio) { if (c && c.ow[i] === folio) { col = [1, .22, .02]; v = 1; } }
        else if (L && c) { v = L.v(c, i, t.b[i], t, sheds); if (v > 0 && (lo <= 0 || v >= vlo) && (hi >= 1 || v <= vhi) && [...chips].every(k => CHIP[k][1](c, i))) col = ramp(L.R, pos(L, v)); }
        const o = i * 16 + 13; if (col) { a[o] = col[0]; a[o + 1] = col[1]; a[o + 2] = col[2]; rows.push([v, t, i]); } else { a[o] = -1; a[o + 1] = a[o + 2] = 0; }
      }
      tx.needsUpdate = true; t.layd = 1;
    }
    U.lay.value = 1;
  }
  const areaR = () => rig.mode === 'street' ? clamp(rig.eye * 1.6, 800, 1e9) : clamp(rig.dist * .75, 500, 1e9), centre = () => { if (rig.mode !== 'street') return [rig.x, rig.y]; const f = Math.min(2500, Math.max(0, rig.eye - 40)); return [rig.sx + Math.sin(rig.yaw) * f, rig.sy + Math.cos(rig.yaw) * f]; };
  let listed = [];
  function list() {
    const [x, y] = centre(), R = areaR(), all = R > 4200, near = folio || all ? rows : rows.filter(r => Math.hypot(r[1].x0 + r[1].b[r[2]][16] - x, r[1].y0 + r[1].b[r[2]][17] - y) < R), S = folio ? 0 : cur.sort;
    near.sort((a, b) => S ? (a[0] - b[0]) * S : (b[1].b[b[2]][6] || 0) - (a[1].b[a[2]][6] || 0)); listed = near; const homes = folio ? rows.reduce((s, r) => s + (r[1].b[r[2]][6] || 0), 0) : 0;
    $('pcount').textContent = folio ? `${num(rows.length)} buildings${homes > 1 ? ', ' + num(homes) + ' homes' : ''}` : `${num(rows.length)} buildings match` + (all ? '' : `, ${num(near.length)} near here`);
    $('plist').innerHTML = near.slice(0, 40).map((r, n) => { const b = r[1].b[r[2]]; return `<li><button type="button" data-n="${n}"><b>${esc(nameOf(r[1], r[2]))}</b><small>${folio ? esc([b[1] ? b[2] : '', b[6] > 1 ? b[6] + ' homes' : ''].filter(Boolean).join(', ')) : esc(cur.f(r[0]))}</small></button></li>`; }).join('') + (near.length > 40 ? `<li class="fine">and ${num(near.length - 40)} more. Download the list to see them all.</li>` : '');
  }
  const refresh = () => { paint(); list(); }, fresh = () => { if ((cur || folio) && D && T().some(t => !t.layd)) { clearTimeout(fresh.t); fresh.t = setTimeout(refresh, 120); } }; // blocks that arrive later get their colors too
  function sliders() { const L = cur; $('plo').value = lo * 1000; $('phi').value = hi * 1000; $('pbar').style.background = `linear-gradient(90deg,${L.R.join(',')})`; $('prange').textContent = `${lo <= 0 ? 'Up' : L.f(snap(L, lo))} to ${L.f(snap(L, hi))}${hi >= 1 && L.id !== 'nrg' && L.id !== 'year' ? ' or more' : ''}`; if (lo <= 0) $('prange').textContent = hi >= 1 ? `${L.f(snap(L, 0))} to ${L.f(snap(L, 1))}${L.id !== 'nrg' && L.id !== 'year' ? ' or more' : ''}` : `Up to ${L.f(snap(L, hi))}`; }
  async function setLayer(id, r) {
    folio = 0; for (const t of T()) t.layd = 0; cur = LAY.find(l => l.id === id) || LAY[0]; lo = r ? r[0] : 0; hi = r ? r[1] : 1; open('layers'); $('pcount').textContent = 'Loading'; try { await get(); } catch { $('pcount').textContent = 'The layer did not load. Check your connection and try again.'; return; } if (cur.id === 'shed') { life.load(); for (let k = 0; k < 60 && !life.sheds(); k++) await new Promise(f => setTimeout(f, 100)); }
    sliders(); refresh();
  }
  async function setOwner(id) { await get(); folio = id; cur = null; open('owner'); $('phead').textContent = D.own[id - 1]; refresh(); const X = rows.map(r => r[1].x0 + r[1].b[r[2]][16]), Y = rows.map(r => r[1].y0 + r[1].b[r[2]][17]); X.sort((a, b) => a - b); Y.sort((a, b) => a - b); const q = (A, p) => A[Math.min(A.length - 1, A.length * p | 0)], w = Math.max(q(X, .95) - q(X, .05), q(Y, .95) - q(Y, .05)); if (rows.length) goTo((q(X, .05) + q(X, .95)) / 2, (q(Y, .05) + q(Y, .95)) / 2, { dist: clamp(w * 1.25, 420, 21000), pitch: w > 5000 ? 1.0 : .7 }); }
  function off() { folio = 0; cur = null; U.lay.value = 0; for (const t of T()) t.layd = 0; close(); }

  /* ---- the panel ---- */
  let tab = '';
  function open(k) {
    tab = k; $('pan').hidden = false; document.body.classList.add('pan'); for (const [b, n] of [['tl', 'layers'], ['ts', 'list'], ['tk', 'share']]) $(b).setAttribute('aria-pressed', k === n);
    if (k === 'layers') { $('phead').textContent = 'Color the city by'; $('pbody').innerHTML = `<select id="psel" aria-label="What to color by">${LAY.map(l => `<option value="${l.id}"${l === cur ? ' selected' : ''}>${l.n}</option>`).join('')}</select><p class="fine" id="pabout">${cur ? cur.about : ''}</p><div class="rng"><i id="pbar"></i><input id="plo" type="range" min="0" max="1000" aria-label="Lowest"><input id="phi" type="range" min="0" max="1000" aria-label="Highest"></div><p id="prange"></p><div class="chips">${CHIP.map((c, i) => `<button type="button" data-c="${i}" aria-pressed="${chips.has(i)}">${c[0]}</button>`).join('')}</div><h3 id="pcount" role="status"></h3><ul id="plist"></ul><div class="row2"><button type="button" id="pcsv">Download the list</button><button type="button" id="poff">Turn off</button></div>`;
      $('psel').onchange = e => setLayer(e.target.value); const mv = () => { let a = +$('plo').value / 1000, b = +$('phi').value / 1000; if (a > b - .02) { if (document.activeElement === $('plo')) a = Math.max(0, b - .02); else b = Math.min(1, a + .02); } lo = a; hi = b; sliders(); clearTimeout(mv.t); mv.t = setTimeout(refresh, 90); }; $('plo').oninput = $('phi').oninput = mv; $('pbody').querySelectorAll('.chips button').forEach(b => b.onclick = () => { const i = +b.dataset.c; chips.has(i) ? chips.delete(i) : chips.add(i); b.setAttribute('aria-pressed', chips.has(i)); refresh(); }); }
    if (k === 'owner') $('pbody').innerHTML = '<p class="fine">Every building the city’s property file lists under this owner’s name. Many landlords use a separate company for each building, so the real holdings can be larger.</p><h3 id="pcount" role="status"></h3><ul id="plist"></ul><div class="row2"><button type="button" id="pcsv">Download the list</button><button type="button" id="poff">Turn off</button></div>';
    if (k === 'list') { $('phead').textContent = 'Your shortlist'; shortlist(); }
    if (k === 'share') {
      const code = () => `<iframe src="${link(null, true).replace('#', '?embed=1#')}" width="100%" height="560" style="border:0" allow="fullscreen" title="Manhattan in 3D"></iframe>`, N = listing(); let me = {}; try { me = JSON.parse(localStorage.getItem('mh-by') || '{}'); } catch { } $('phead').textContent = 'Share this view';
      $('pbody').innerHTML = '<p>The link opens exactly what you see now: the spot, the time of day, the building and the map layer.</p><div class="row2"><button type="button" id="hl">Copy link</button><button type="button" id="hp">Save a picture</button></div><h3>Put your listing on it</h3><p class="fine">Optional. It shows on the view for anyone who opens the link, and is stored only in the link.</p><label class="fld">Headline<input id="hn" maxlength="90" placeholder="Apartment 14B, two bedrooms" autocomplete="off"></label><label class="fld">Your name and contact<input id="hb" maxlength="120" placeholder="Name, phone or email" autocomplete="off"></label><p class="fine">More than one listing? <a href="links.html" target="_blank" rel="noopener">Make links for a whole list</a></p><h3>Put it on a website</h3><p class="fine">Paste this where the map should go.</p><textarea id="he" readonly rows="4" aria-label="Embed code"></textarea><div class="row2"><button type="button" id="hc">Copy embed code</button></div>';
      $('hn').value = N.t; $('hb').value = N.by; if (!N.by && me.by) $('hb').placeholder = me.by; const upd = () => { N.set($('hn').value, $('hb').value); $('he').value = code(); }; $('hn').oninput = $('hb').oninput = upd; $('hb').onfocus = () => { if (!$('hb').value && me.by) { $('hb').value = me.by; upd(); } }; $('hb').onblur = () => { if (N.by) try { localStorage.setItem('mh-by', JSON.stringify({ ...me, by: N.by })); } catch { } }; $('he').value = code(); $('he').onfocus = () => { $('he').value = code(); $('he').select(); }; $('hl').onclick = () => link(); $('hp').onclick = picture; $('hc').onclick = () => (navigator.clipboard ? navigator.clipboard.writeText(code()) : Promise.reject()).then(() => say('Embed code copied'), () => $('he').select());
    }
    if (k === 'layers' || k === 'owner') { $('plist').onclick = e => { const b = e.target.closest('button'); if (!b) return; const r = listed[+b.dataset.n], q = r[1].b[r[2]]; goTo(r[1].x0 + q[16], r[1].y0 + q[17], { dist: Math.max(260, q[7] / 10 * 2.6), pitch: .5 }); show(r[1], r[2]); }; $('poff').onclick = off; $('pcsv').onclick = csv; }
  }
  function close() { tab = ''; $('pan').hidden = true; document.body.classList.remove('pan'); $('tl').setAttribute('aria-pressed', 'false'); $('ts').setAttribute('aria-pressed', 'false'); $('tk').setAttribute('aria-pressed', 'false'); }
  function csv() {
    const q = s => '"' + String(s ?? '').replace(/"/g, '""') + '"', H = ['Name', 'Address', 'City building number', 'Year built', 'Floors', 'Homes', ...(folio ? ['Owner'] : [cur.n]), 'Rent stabilized homes', 'Hazardous violations open', 'Unused building rights sq ft', 'Last sale year', 'Longitude', 'Latitude'], L = [H.map(q).join(',')];
    for (const [v, t, i] of listed) { const b = t.b[i], c = D.t[t.k]; L.push([b[1], b[2], b[0], b[4] || '', b[5] || '', b[6] || '', folio ? D.own[folio - 1] : +(+v).toFixed(1), c.fl[i] & 1 ? 'yes' : '', c.hz[i] < 0 ? '' : c.hz[i], c.al[i] * 100 || '', c.sy[i] ? 1900 + c.sy[i] : '', ((t.x0 + b[16]) / 84330 - 73.979241).toFixed(6), ((t.y0 + b[17]) / 111045 + 40.770524).toFixed(6)].map(q).join(',')); }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([L.join('\n')], { type: 'text/csv' })); a.download = `manhattan-${folio ? 'owner' : cur.id}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); say(`Saved ${num(listed.length)} buildings`);
  }

  /* ---- shortlist ---- */
  let S = []; try { S = JSON.parse(localStorage.getItem('mh-list') || '[]').filter(s => Array.isArray(s)); } catch { }
  const keep = () => { try { localStorage.setItem('mh-list', JSON.stringify(S)); } catch { } $('ts').textContent = S.length ? `Shortlist (${S.length})` : 'Shortlist'; };
  const where = s => { const t = tiles.get(s[0]), i = t && t.b ? t.b.findIndex(b => b[0] === s[1]) : -1; return i < 0 ? null : [t, i]; };
  const has = (t, i) => S.some(s => s[0] === t.k && s[1] === t.b[i][0]);
  function toggle(t, i) { const n = t.b[i][0]; if (!n) return say('This one has no city building number, so it can’t be saved.'); if (has(t, i)) S = S.filter(s => !(s[0] === t.k && s[1] === n)); else if (S.length >= 12) return say('The shortlist holds 12 buildings. Remove one first.'); else S.push([t.k, n]); keep(); if (tab === 'list') shortlist(); }
  async function facts() { const out = []; for (const s of S) { const w = where(s); if (!w) continue; const q = await record(s[0], s[1]).catch(() => null); out.push([...w, q && q[0], q && q[1], s]); } return out; }
  const COMP = [['Tenants pay, on average', (b, r) => r && r.e ? 'about ' + usd(Math.round(r.e / 50) * 50) : ''], ['Asking, 1 bed nearby', (b, r, m) => r && r.a && m.ask[r.a] && m.ask[r.a][1] ? usd(m.ask[r.a][1]) : ''], ['Rent stabilized homes', (b, r) => r ? r.r ? 'Yes' : 'Not listed' : ''], ['Hazardous violations', (b, r) => r && r.h ? String(r.h[0] + r.h[1]) : ''], ['Heat, noise, pest calls', (b, r) => r && r.n ? (r.c || [0, 0, 0]).map((v, k) => v ? v + ['heat', ' noise', ' pests'][k].replace(/^ ?/, ' ') : '').filter(Boolean).join(', ') || 'None' : ''], ['Bedbugs reported', (b, r) => r && r.bb ? String(r.bb[0]) : ''], ['Sidewalk shed', (b, r, m, s) => s ? 'Yes' : 'No'], ['Built', b => b[4] || ''], ['Floors', b => b[5] || ''], ['Homes', b => b[6] || ''], ['Owner', (b, r) => r && r.o || ''], ['Neighborhood', (b, r) => r && r.a || '']];
  async function shortlist() {
    if (!S.length) { $('pbody').innerHTML = '<p>Open a building and press Save. Your picks show up here side by side, and one link shares them all.</p>'; return; }
    $('pbody').innerHTML = '<p>Loading</p>'; life.load(); const F = await facts(); if (tab !== 'list') return;
    $('pbody').innerHTML = '<ul id="slist">' + F.map(([t, i, r], n) => { const b = t.b[i]; return `<li><button type="button" data-n="${n}"><b>${esc(nameOf(t, i))}</b><small>${esc([r && r.e ? 'about ' + usd(Math.round(r.e / 50) * 50) : '', r && r.r ? 'stabilized' : '', r && r.h ? (r.h[0] + r.h[1] || 'no') + ' violations' : ''].filter(Boolean).join(', ') || b[2] || '')}</small></button><button type="button" class="rm" data-n="${n}" aria-label="Remove ${esc(nameOf(t, i))}">×</button></li>`; }).join('') + '</ul><div class="row2"><button type="button" id="scomp">Compare side by side</button><button type="button" id="slink">Copy link</button></div>';
    $('slist').onclick = e => { const b = e.target.closest('button'); if (!b) return; const [t, i] = F[+b.dataset.n]; if (b.className === 'rm') return toggle(t, i); const q = t.b[i]; goTo(t.x0 + q[16], t.y0 + q[17], { dist: Math.max(260, q[7] / 10 * 2.6), pitch: .5 }); show(t, i); };
    $('slink').onclick = () => link('list=' + S.map(s => s.join('.')).join('~')); $('scomp').onclick = () => compare(F);
  }
  function compare(F) {
    const sh = life.sheds() || {}, d = $('comp'); $('ctable').innerHTML = `<thead><tr><th></th>${F.map(([t, i]) => `<th scope="col">${esc(nameOf(t, i))}<small>${esc(t.b[i][1] ? t.b[i][2] || '' : '')}</small></th>`).join('')}</tr></thead><tbody>${COMP.map(([n, f]) => { const c = F.map(([t, i, r, m]) => String(f(t.b[i], r, m, sh[t.b[i][0]]) ?? '')); return c.some(Boolean) ? `<tr><th scope="row">${n}</th>${c.map(v => `<td>${esc(v) || '<i>no record</i>'}</td>`).join('')}</tr>` : ''; }).join('')}</tbody>`;
    $('cdate').textContent = 'Made ' + new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) + ' with Manhattan in 3D. City records downloaded December 2026; rent is our estimate, not a quote.'; document.exitPointerLock && document.exitPointerLock(); d.showModal();
  }
  $('tl').onclick = () => tab === 'layers' ? close() : cur ? (open('layers'), sliders(), list()) : setLayer('rent'); $('ts').onclick = () => tab === 'list' ? close() : open('list'); $('tk').onclick = () => tab === 'share' ? close() : open('share'); $('px').onclick = () => tab === 'list' || tab === 'share' ? close() : off(); $('compx').onclick = () => $('comp').close(); $('compp').onclick = () => print(); keep();
  return {
    fresh, has, toggle, setLayer, setOwner, off, get, get on() { return !!(cur || folio); }, get state() { return cur ? `layer=${cur.id}${lo > 0 || hi < 1 ? '.' + Math.round(lo * 1000) + '.' + Math.round(hi * 1000) : ''}` : folio ? 'owner=' + folio : ''; },
    addList(L) { for (const s of L) if (!S.some(q => q[0] === s[0] && q[1] === s[1]) && S.length < 12) S.push(s); keep(); open('list'); const w = L.map(where).filter(Boolean); if (w.length) { const X = w.map(([t, i]) => t.x0 + t.b[i][16]), Y = w.map(([t, i]) => t.y0 + t.b[i][17]), m = A => (Math.min(...A) + Math.max(...A)) / 2; goTo(m(X), m(Y), { dist: clamp(Math.hypot(Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y)) * 1.5, 420, 20000), pitch: .7 }); } },
    ownerOf(t, i) { const c = D && D.t[t.k], o = c && c.ow[i]; if (!o) return null; let n = 0; for (const k in D.t) for (const v of D.t[k].ow) if (v === o) n++; return [o, n]; }
  };
}
