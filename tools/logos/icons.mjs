// Draw the Simple Icons named in table.txt as transparent PNGs. usage: node icons.mjs <work folder> <simple-icons/icons folder>
// needs: npm i playwright simple-icons
import fs from 'fs'; import { chromium } from 'playwright';
const [work, src] = process.argv.slice(2), table = new URL('./table.txt', import.meta.url); fs.mkdirSync(work + '/icons', { recursive: true });
const need = new Set(); for (const m of fs.readFileSync(table, 'utf8').matchAll(/si:([a-z0-9]+),([0-9a-f]{6})/g)) need.add(m[1] + ' ' + m[2]);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 480, height: 480 } });
for (const n of need) { const [i, c] = n.split(' '); if (fs.existsSync(`${work}/icons/${i}_${c}.png`)) continue; const d = fs.readFileSync(`${src}/${i}.svg`, 'utf8').match(/<path d="([^"]+)"/)[1]; await p.setContent(`<body style="margin:0;background:none"><svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 24 24" style="display:block"><path fill="#${c}" d="${d}"/></svg>`); await p.screenshot({ path: `${work}/icons/${i}_${c}.png`, omitBackground: true }); }
await b.close(); console.log('icons', need.size);
