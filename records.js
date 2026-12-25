// City records for the building card: rent, owner, price, upkeep. Data comes from tools/facts.py, one file per 3 x 3 tiles, loaded when a card opens.
import { ASKING_RENTS } from './config.js';
const got = new Map(); let meta = null;
const J = p => fetch('data/' + p).then(r => { if (!r.ok) throw Error(p + ' ' + r.status); return r.json(); });
export async function record(tile, bin) {
  const f = tile.split('_').map(v => Math.floor(v / 3)).join('_');
  meta ||= J('facts.json').catch(e => { meta = null; throw e; }); const m = await meta; if (!m.files.includes(f)) return null;
  if (!got.has(f)) { const p = J('f/' + f + '.json'); got.set(f, p); p.catch(() => got.delete(f)); }
  const r = (await got.get(f))[bin]; return r ? [r, m] : null;
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const usd = v => '$' + Math.round(v).toLocaleString('en-US'), big = v => v >= 1e9 ? '$' + (v / 1e9).toFixed(2) + ' billion' : v >= 1e7 ? '$' + (v / 1e6).toFixed(1) + ' million' : usd(v), sqft = v => Math.round(v).toLocaleString('en-US') + ' sq ft';
const MO = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), when = d => MO[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4), some = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const row = (a, v, n) => `<div><dt>${a}</dt><dd>${v}${n ? `<small>${n}</small>` : ''}</dd></div>`, rows = a => `<dl class="rows">${a.join('')}</dl>`;

export function rentPane(r, m) {
  if (!r.a) return ''; const L = [], q = m.ask[r.a]; let h = '';
  if (r.o === 'NYC Housing Authority') return rows([row('Public housing', 'Rent is set by income', 'Apartments go through the NYC Housing Authority waiting list.')]) + upkeep(r, m);
  if (q && ASKING_RENTS) h = `<h3>Asking rents in ${esc(r.a.replace('/PCV', ' and Peter Cooper Village'))}</h3><dl class="beds">${['Studio', '1 bed', '2 bed', '3+ bed'].map((b, i) => `<div><dt>${b}</dt><dd>${q[i] ? usd(q[i]) : 'n/a'}</dd></div>`).join('')}</dl><p class="fine">Neighborhood median, ${when(m.month)}, from <a href="https://streeteasy.com/blog/data-dashboard/" target="_blank" rel="noopener">StreetEasy</a>. Not a quote for this building.</p>`;
  if (r.e) { const f = v => usd(Math.round(v / 50) * 50); L.push(row('Tenants here pay, on average', `${f(r.e / (1 + m.err))} to ${f(r.e * (1 + m.err))} a month`, 'Our estimate from city income and tax records. It counts long-time tenants, so an empty apartment usually asks more.')); }
  else if (r.k === 'condo') L.push(row('Renting here', 'From each apartment’s owner', 'This is a condominium.')); else if (r.k === 'coop') L.push(row('Renting here', 'Sublets only', 'This is a co-op. The board usually has to approve you.'));
  if (r.k !== 'condo' && r.k !== 'coop' || r.r) L.push(row('Rent stabilized', r.r ? 'Yes, at least some homes' : 'Not on the state list', r.r ? 'On the state’s 2024 list. Ask which apartments.' : ''));
  return h + rows(L) + upkeep(r, m);
}
function upkeep(r, m) {
  const L = [], h = r.h; if (h) { const n = h[0] + h[1], p = h[2]; L.push(row('Hazardous violations open', n || 'None', n ? (h[1] ? h[1] + (h[1] === 1 ? ' is' : ' are') + ' immediately hazardous. ' : '') + (p >= 50 ? `More per home than ${p}% of buildings.` : p !== undefined ? 'Fewer per home than most.' : '') : 'Issued since ' + m.since + '.')); }
  const c = r.c || [0, 0, 0]; L.push(row('Complaints, past year', c.some(v => v) ? [[c[0], 'heat'], [c[1], 'noise'], [c[2], 'pests']].filter(v => v[0]).map(v => v[0] + ' ' + v[1]).join(', ') : 'None', 'Calls to 311 about this address.'));
  if (r.bb) L.push(row('Bedbugs', r.bb[0] ? some(r.bb[0], 'home') + ' reported' : 'None reported', 'Owner’s ' + r.bb[1] + ' filing.')); if (r.lt) L.push(row('Housing court', some(r.lt, 'case'), 'Since ' + m.since + '.'));
  return '<h3>How it is kept</h3>' + rows(L);
}
export function ownPane(r, m) {
  const L = [], z = r.z; if (r.o) L.push(row('Owner', esc(r.o)));
  if (r.s) L.push(row('Last full sale', big(r.s[1]), when(r.s[0]) + (r.s[2] > 1 ? `. One price for ${r.s[2]} lots together.` : ''))); else if (r.k !== 'condo' && r.k !== 'coop') L.push(row('Last full sale', 'No price on record'));
  if (r.u) { L.push(row('Latest apartment sale', big(r.u[1]), (r.u[2] ? 'Apt ' + esc(r.u[2]) + ', ' : '') + when(r.u[0]))); if (r.u[3]) L.push(row('Median apartment sale', big(r.u[3]), some(r.u[4], 'sale') + ' in two years')); }
  if (r.v) { L.push(row('City valuation', big(r.v[0]), m.tax + ' tax roll. Often below what it would sell for.')); if (r.v[1]) L.push(row('Property tax', big(r.v[1]) + ' a year', 'Before abatements and credits.')); }
  let h = rows(L);
  if (z) { const M = z[3] * z[1], left = M - z[2]; h += '<h3>What could be built</h3>' + rows([row('Zoning', esc(z[0]), 'Lot of ' + sqft(z[1])), ...(M ? [row('Unused building rights', left > M * .04 ? 'About ' + sqft(Math.round(left / 100) * 100) : 'None', (left < -M * .04 ? 'Bigger than today’s rules allow. ' : '') + (z[4] ? 'Landmark: changes need city approval.' : left > M * .04 ? 'Floor area only. Height limits and bonuses change it.' : ''))] : [])]); }
  if (r.nb) h += `<p class="fine">Price, tax and zoning cover all ${r.nb} buildings on this lot.</p>`;
  const l = String(r.l); return h + `<p class="fine"><a href="https://a836-acris.nyc.gov/bblsearch/bblsearch.asp?borough=1&amp;block=${+l.slice(1, 6)}&amp;lot=${+l.slice(6)}" target="_blank" rel="noopener">See the deeds and mortgages</a> in the city register.</p>`;
}
export function worksPane(r, shed) { // shed: [first, last] month of the permits, as 201903
  const L = [], my = v => MO[v % 100 - 1] + ' ' + Math.floor(v / 100), g = s => s >= 85 ? 'A' : s >= 70 ? 'B' : s >= 55 ? 'C' : 'D';
  if (r.nb && r.n > 1) L.push(row('Homes on the lot', r.n.toLocaleString('en-US'), `Counted across its ${r.nb} buildings together.`));
  if (shed) { const n = new Date(), y = (n.getFullYear() * 12 + n.getMonth() - Math.floor(shed[0] / 100) * 12 - shed[0] % 100 + 1) / 12; L.push(row('Sidewalk shed', y < 1 ? 'Up since ' + my(shed[0]) : `Up ${y < 1.95 ? 'over a year' : 'about ' + Math.round(y) + ' years'}`, (y < 1 ? 'Going by its permits' : 'Going by permits since ' + my(shed[0])) + '. The current one runs to ' + my(shed[1]) + '.')); }
  if (r.p) L.push(row('Work permits active', r.p[0] === 1 ? 'One kind of work' : r.p[0] + ' kinds of work', r.p[1] && !shed ? 'Includes a sidewalk shed.' : '')); if (r.fs !== undefined) L.push(row('Facade inspection', ['Safe', 'Safe, repairs due', 'Unsafe'][r.fs]));
  if (r.es) L.push(row('Energy', r.es + ' of 100', 'Grade ' + g(r.es) + ' on the city’s scale')); if (r.w) L.push(row('Flood zone', 'Yes', 'On the federal flood map.')); return L.length ? rows(L) : '';
}
