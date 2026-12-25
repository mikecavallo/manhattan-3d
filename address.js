// Finds a building from an address the way people write it: "200 E 62nd St, Apt 14B, New York, NY 10065".
// Used by links such as #view=200 East 62nd Street&floor=14 and by links.html. The list of buildings is data/search.json: [name, address, x, y, height, building number].
const W = { street: 'st', str: 'st', saint: 'st', avenue: 'ave', av: 'ave', aveneu: 'ave', west: 'w', east: 'e', north: 'n', south: 's', place: 'pl', plce: 'pl', boulevard: 'blvd', bl: 'blvd', bvd: 'blvd', road: 'rd', drive: 'dr', lane: 'ln', square: 'sq', terrace: 'ter', parkway: 'pkwy', court: 'ct', plaza: 'plz',
  first: '1', second: '2', third: '3', fourth: '4', fifth: '5', sixth: '6', seventh: '7', eighth: '8', ninth: '9', tenth: '10', eleventh: '11', twelfth: '12' };
const SAME = [['ave of the americas', '6 ave'], ['ave of americas', '6 ave'], ['lenox ave', 'malcolm x blvd'], ['cathedral pkwy', 'w 110 st'], ['adam clayton powell jr blvd', 'adam clayton powell blvd'], ['mac dougal', 'macdougal'], ['laguardia', 'la guardia'], ['cpw', 'central park w'], ['cps', 'central park s'], ['cpn', 'central park n']];
export function street(s) {
  let t = ' ' + s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f'’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  t = t.replace(/ (\d+) ?(st|nd|rd|th) /g, (m, n, e, i, a) => e === 'st' && !/^\s*(st|street|str|ave|avenue|av|pl|place|rd|road|ter|terrace)\b/.test(a.slice(i + m.length - 1)) && n % 10 !== 1 ? ` ${n} st ` : ` ${n} `); // "62 St" is a street, "61st St" an ordinal
  t = t.trim().split(' ').map(w => W[w] || w).join(' '); for (const [a, b] of SAME) t = t.replace(a, b); return t;
}
// Splits what was typed into house number, street, apartment and floor.
export function parse(text) {
  let s = ' ' + String(text || '').replace(/\s+/g, ' ').trim() + ' ', unit = '', floor = 0, top = false;
  s = s.replace(/[\s,(]*\b(\d+)(?:st|nd|rd|th)?[ -]+(?:floor|fl)\b\.?/i, (m, n) => { floor = +n; return ' '; }).replace(/[\s,(]*\b(?:floor|fl)\.? ?(\d+)\b/i, (m, n) => { floor = floor || +n; return ' '; });
  s = s.replace(/[\s,(]*(?:\b(?:apartment|apt|unit|suite|ste|residence)\b\.?|#)\s*#?\s*([a-z0-9][a-z0-9-]*)/i, (m, u) => { unit = u.toUpperCase(); return ','; });
  if (!unit) s = s.replace(/[\s,(]+(ph[a-z0-9-]*|penthouse(?: [a-z0-9])?)\b/i, (m, u) => { unit = u.toUpperCase(); return ','; });
  const parts = s.split(',').map(p => p.trim()).filter(Boolean); if (!unit && parts[1] && /^(?=.*\d)(?!1\d{4}$)[a-z0-9-]{1,6}$/i.test(parts[1])) unit = parts[1].toUpperCase();
  let a = (parts.find(p => /^\d+\S*\s+\S/.test(p)) || parts[0] || '').replace(/\s+(new york( city)?|nyc|manhattan)?\s*(,?\s*ny)?\s*(1\d{4}(-\d{4})?)?$/i, '').trim();
  if (!unit) a = a.replace(/(\S\s+\S.*?)\s+(?!\d+(?:st|nd|rd|th)$)(\d{1,3}-?[a-z]{1,2}\d?|\d{1,2}-\d{1,4})$/i, (m, x, u) => { unit = u.toUpperCase(); return x; });
  if (/^PH|^PENT/.test(unit)) top = true; else if (unit && !floor) { const m = unit.match(/^(\d+)-?([A-Z]*)(\d*)$/); if (m) floor = !m[2] && !m[3] && m[1].length > 2 ? +m[1].slice(0, -2) : +m[1]; }
  const m = a.match(/^(\d+)(?:-(\d+))?([a-z])?\s+(?:1\/2 )?(.*)$/i); if (floor > 130) floor = 0;
  return m && m[4] ? { num: +m[1], street: street(m[4]), unit, floor, top, text: a } : { num: 0, street: '', unit, floor, top, text: a };
}
export function finder(B) {
  const at = new Map(), line = new Map(), named = new Map(); const add = (n, s, b, own) => { const k = n + ' ' + s, o = at.get(k); if (!o || own && !o[1] || own === o[1] && b[4] > o[0][4]) at.set(k, [b, own]); if (own) { if (!line.has(s)) line.set(s, []); line.get(s).push([n, b]); } };
  for (const b of B) {
    if (b[0]) { const n = street(b[0]), o = named.get(n); if (!o || b[4] > o[4]) named.set(n, b); }
    const m = (b[1] || '').match(/^(\d+)(?:-(\d+))?[A-Z]?\s+(?:1\/2 |REAR(?:-\w)? )?(.*)$/); if (!m) continue; const s = street(m[3]), n = +m[1]; let e = m[2] ? +m[2] : n; add(n, s, b, true);
    if (m[2] && m[2].length < m[1].length) e = +(m[1].slice(0, -m[2].length) + m[2]); if (e > n && e - n < 80) for (let q = n + 2; q <= e; q += 2) add(q, s, b, false);
  }
  return text => { // { building, exact, unit, floor, top } or null
    const p = parse(text), out = (b, exact) => ({ b, exact, unit: p.unit, floor: p.floor, top: p.top });
    if (p.num) {
      let s = p.street; if (!line.has(s)) { const c = [...line.keys()].filter(k => k.startsWith(s + ' ') || s.startsWith(k + ' ')); if (c.length === 1 || c.length && new Set(c.map(k => k.length)).size === c.length) s = c.sort((a, b) => Math.abs(a.length - s.length) - Math.abs(b.length - s.length))[0]; }
      const hit = at.get(p.num + ' ' + s); if (hit) return out(hit[0], true);
      let best = null, q = 13; for (const [n, b] of line.get(s) || []) { const d = Math.abs(n - p.num); if (d < q && !(d & 1)) { q = d; best = b; } } if (best) return out(best, false); // a house number inside a wider building is often missing from the city's list
    }
    const b = named.get(street(p.text)) || named.get('the ' + street(p.text)) || named.get(street(p.text).replace(/^the /, '')); return b ? out(b, true) : null;
  };
}
