// A one-page sheet for one window: the view, the sun, what is close by and the building's record. Made to be printed or saved as a PDF.
import { record } from './records.js';
const $ = id => document.getElementById(id), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), num = v => Math.round(v).toLocaleString('en-US');
const NEAR = [['grocery', 'grocery store', 'grocery stores'], ['pharmacy', 'pharmacy', 'pharmacies'], ['cafe', 'cafe', 'cafes'], ['food', 'restaurant', 'restaurants'], ['laundry', 'laundry', 'laundries'], ['fitness', 'gym', 'gyms']];
// Walking time from straight-line distance: Manhattan's grid makes the real path about a quarter longer, at 80 metres a minute.
const mins = d => Math.max(1, Math.round(d * 1.25 / 80));

export function makeReport({ tiles, index, subway, parks, shot, link, facing, hoursT, say }) {
  const box = JSON.parse(localStorage.getItem('mh-by') || '{}');
  function around(x, y) {
    const st = {}; for (const s of subway()) { const d = Math.hypot(s[2] - x, s[3] - y); if (d < 1300 && !(st[s[0] + s[1]] && st[s[0] + s[1]].d < d)) st[s[0] + s[1]] = { n: s[0], l: s[1], d }; }
    const cats = index().cats, C = NEAR.map(() => 0); for (const t of tiles.values()) { if (!t.s || Math.hypot(t.x0 + 256 - x, t.y0 + 256 - y) > 760) continue; for (const s of t.s) { const k = NEAR.findIndex(q => cats[s[1]] === q[0]); if (k >= 0 && Math.hypot(t.x0 + s[2] / 10 - x, t.y0 + s[3] / 10 - y) < 320) C[k]++; } }
    const pk = parks().filter(k => k[3] > 22 && !/Parkway|Triangle/.test(k[0])).map(k => [k[0], Math.max(0, Math.hypot(k[1] - x, k[2] - y) - k[3] * .8)]).sort((a, b) => a[1] - b[1])[0];
    return { st: Object.values(st).sort((a, b) => a.d - b.d).slice(0, 4), C, pk };
  }
  // when the sun comes in: one row per season, 5 am to 9 pm
  const chart = u => { const W = 560, L = 62, x = h => L + (h - 5) / 16 * (W - L - 74); return `<svg viewBox="0 0 ${W} 126" role="img" aria-label="Hours of direct sun by season">${[6, 9, 12, 15, 18].map(h => `<line x1="${x(h)}" x2="${x(h)}" y1="6" y2="102" stroke="#d9dcde"/><text x="${x(h)}" y="118" text-anchor="middle" class="ax">${(h + 11) % 12 + 1} ${h < 12 ? 'am' : 'pm'}</text>`).join('')}${u.map((d, i) => `<text x="0" y="${27 + i * 32}">${d.name}</text>${d.num.map(r => `<rect x="${x(r[0])}" y="${13 + i * 32}" width="${Math.max(2, x(r[1]) - x(r[0]))}" height="18" rx="4" fill="#c25200"/>`).join('')}<text x="${W}" y="${27 + i * 32}" text-anchor="end" class="v">${hoursT(d.min)}</text>`).join('')}</svg>`; };
  async function open(w, v, u, s) {
    const b = w.r, x = w.t.x0 + b[16], y = w.t.y0 + b[17], name = b[1] || b[2] || 'This building', d = $('rep'), a = around(x, y); document.exitPointerLock && document.exitPointerLock();
    const im = shot(w); let q = null; try { q = (await record(w.t.k, b[0]))[0]; } catch { }
    const facts = [['Built', b[4]], ['Floors', b[5]], ['Homes', b[6] > 1 ? num(b[6]) : ''], ['Architect', b[13]], ['Style', b[14]], ['Historic district', b[15]]].filter(f => f[1]);
    const rec = q ? [['Rent stabilized homes', q.r ? 'Yes, on the state’s list' : 'Not on the state’s list'], ['Average rent tenants pay', q.e ? 'About $' + num(Math.round(q.e / 50) * 50) + ' a month, our estimate' : ''], ['Hazardous violations open', q.h ? String(q.h[0] + q.h[1]) : ''], ['Heat, noise and pest calls', q.n ? (q.c || [0, 0, 0]).reduce((p, c) => p + c, 0) + ' in the past year' : ''], ['Facade inspection', q.fs === 2 ? 'Rated unsafe' : q.fs === 1 ? 'Safe, repairs due' : q.fs === 0 ? 'Safe' : ''], ['Flood zone', q.w ? 'Yes, on the federal map' : '']].filter(f => f[1]) : [];
    const dl = L => `<dl>${L.map(f => `<div><dt>${f[0]}</dt><dd>${esc(f[1])}</dd></div>`).join('')}</dl>`, near = a.C.map((n, i) => n ? n + ' ' + NEAR[i][n === 1 ? 1 : 2] : '').filter(Boolean);
    $('repb').innerHTML = `<header><div><h2 contenteditable="true" spellcheck="false" aria-label="Title">${esc(name)}, floor ${w.f}</h2><p>${esc([b[1] ? b[2] : '', 'facing ' + facing(s[2], s[3])].filter(Boolean).join(', '))}</p></div><p class="by" contenteditable="true" spellcheck="false" aria-label="Your name and contact">${esc(box.by || 'Your name and contact')}</p></header>
      <figure><img src="${im[0]}" alt="The view from floor ${w.f}"><figcaption>The view from floor ${w.f}, drawn from the city’s 3D survey</figcaption></figure>
      <div class="c2"><section><h3>Direct sun</h3>${chart(u)}</section><section><h3>In view</h3><p>${v.sees.length ? esc(v.sees.slice(0, 9).join(', ').replace(/^./, c => c.toUpperCase())) : 'Neighboring buildings'}.</p><p>${v.near < 400 ? 'The nearest building straight ahead at this height is ' + Math.round(v.near * 3.281 / 5) * 5 + ' feet away.' : 'Nothing this tall stands straight ahead.'}</p></section></div>
      <div class="c2"><section><h3>Close by</h3><ul>${a.st.map(t => `<li><b>${esc(t.n)}</b> ${t.l.split(' ').map(l => `<i>${esc(l)}</i>`).join('')} about ${mins(t.d)} min on foot</li>`).join('')}${a.pk ? `<li><b>${esc(a.pk[0])}</b> about ${mins(a.pk[1])} min on foot</li>` : ''}${near.length ? `<li>Within 5 minutes: ${near.join(', ')}</li>` : ''}</ul></section><section class="where"><h3>Where it is</h3><img src="${im[1]}" alt="The building from above, highlighted"></section></div>
      <div class="c2"><section><h3>The building</h3>${dl(facts)}</section><section id="reprec"><h3>Public record</h3>${dl(rec)}</section></div>
      <footer><p>See it live: <b>${esc(link())}</b></p><p>Made ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })} with Manhattan in 3D. Sun and view are calculated from surveyed building heights, without trees or window size; floor heights are averages. Walking times are estimates. Records downloaded December 2026. Check anything you rely on. Map data: City of New York, © OpenStreetMap contributors.</p></footer>`;
    const by = $('repb').querySelector('.by'); by.onfocus = () => { if (by.textContent === 'Your name and contact') by.textContent = ''; }; by.onblur = () => { box.by = by.textContent.trim(); try { localStorage.setItem('mh-by', JSON.stringify(box)); } catch { } if (!box.by) by.textContent = 'Your name and contact'; };
    $('reprx').checked = true; d.showModal(); d.scrollTop = 0;
  }
  $('reprx').onchange = e => { $('reprec').hidden = !e.target.checked; }; $('repx').onclick = () => $('rep').close();
  $('repp').onclick = () => print();
  // An open dialog prints badly (it stays in the top layer), so print a plain copy of it.
  addEventListener('beforeprint', () => {
    const from = $('rep').open ? $('repb') : $('comp').open ? $('comp') : null; $('prt') && $('prt').remove(); if (!from) return;
    const p = document.createElement('div'); p.id = 'prt'; p.className = from.id; p.innerHTML = from.innerHTML; p.querySelectorAll('[id]').forEach(e => e.removeAttribute('id')); p.querySelectorAll('button').forEach(e => e.remove());
    const by = p.querySelector('.by'); if (by && by.textContent === 'Your name and contact') by.classList.add('empty'); document.body.append(p);
  });
  addEventListener('afterprint', () => $('prt') && $('prt').remove());
  return { open, around };
}
