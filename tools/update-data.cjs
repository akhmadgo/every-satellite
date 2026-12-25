// Rebuilds data/satellites.csv and data/debris.csv from CelesTrak.   node tools/update-data.cjs [folder with files already downloaded] [debris]
// CelesTrak refreshes about every 2 hours and blocks people who download the same file more often, so run this once a day at most.
const fs = require('fs'), path = require('path'), dir = process.argv[2], out = path.join(__dirname, '../data/satellites.csv');
// Earlier groups win when a satellite is in several.
const GROUPS = ['stations', 'gnss', 'weather', 'science', 'geodetic', 'tdrss', 'resource', 'military', 'planet', 'spire', 'cubesat', 'geo', 'radar', 'sarsat', 'x-comm', 'other-comm', 'engineering', 'education'];
const COLS = ['OBJECT_NAME', 'OBJECT_ID', 'EPOCH', 'MEAN_MOTION', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE', 'ARG_OF_PERICENTER', 'MEAN_ANOMALY', 'NORAD_CAT_ID', 'BSTAR', 'MEAN_MOTION_DOT', 'MEAN_MOTION_DDOT'];
// Debris with public positions: the four breakups CelesTrak lists as groups.
const BREAKUPS = ['fengyun-1c-debris', 'cosmos-2251-debris', 'iridium-33-debris', 'cosmos-1408-debris'];
const split = l => (l.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || []).map(c => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'));
const parse = t => { const [h, ...rows] = t.trim().split(/\r?\n/), H = split(h); return rows.map(l => { const v = split(l); return Object.fromEntries(H.map((k, i) => [k, v[i] ?? ''])); }); };
const quote = v => /[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
async function get(file, url) {
  let text;
  if (dir) text = fs.readFileSync(path.join(dir, file), 'utf8');
  else { const r = await fetch(url); text = await r.text(); if (!r.ok) throw new Error(`${url} answered ${r.status}: ${text.slice(0, 200)}`); }
  const rows = parse(text); if (!rows.length || !rows[0].OBJECT_NAME) throw new Error(`${file} is not the expected CSV: ${text.slice(0, 200)}`); return rows;
}
const gp = g => `https://celestrak.org/NORAD/elements/gp.php?GROUP=${g}&FORMAT=csv`;
async function debris() {
  const sgp4 = require('../lib/satellite.min.js'), rows = [], bad = [];
  /* leave out pieces whose orbit data gives no position */
  const usable = r => { try { const q = sgp4.propagate(sgp4.json2satrec(r), new Date()); return !!q && !!q.position && isFinite(q.position.x); } catch { return false; } };
  for (const g of BREAKUPS) for (const r of await get(`${g}.csv`, gp(g))) if (!usable(r)) bad.push(`${r.OBJECT_NAME} ${r.NORAD_CAT_ID}`); else rows.push([...COLS.map(k => r[k]), g].map(quote).join(','));
  fs.writeFileSync(path.join(__dirname, '../data/debris.csv'), [[...COLS, 'GROUP'].join(','), ...rows].join('\n') + '\n'); console.log(`Saved ${rows.length} pieces of debris to data/debris.csv` + (bad.length ? `, left out ${bad.join(', ')}` : ''));
}
(async () => {
  if (process.argv[3] === 'debris') return debris();
  const active = await get('active.csv', gp('active')), cat = new Map((await get('satcat.csv', 'https://celestrak.org/pub/satcat.csv')).map(r => [r.NORAD_CAT_ID, r])), group = new Map();
  for (const g of GROUPS) for (const r of await get(`g_${g}.csv`, gp(g))) if (!group.has(r.NORAD_CAT_ID)) group.set(r.NORAD_CAT_ID, g);
  if (active.length < 5000) throw new Error(`Only ${active.length} satellites came back, so the old file was kept.`);
  const lines = active.map(r => { const c = cat.get(r.NORAD_CAT_ID) || {}; return [...COLS.map(k => r[k]), group.get(r.NORAD_CAT_ID) || '', c.OWNER || '', c.LAUNCH_DATE || ''].map(quote).join(','); });
  fs.writeFileSync(out, [[...COLS, 'GROUP', 'OWNER', 'LAUNCH'].join(','), ...lines].join('\n') + '\n');
  console.log(`Saved ${lines.length} satellites to data/satellites.csv`);
  await debris();
})().catch(e => { console.error(e.message); process.exit(1); });
