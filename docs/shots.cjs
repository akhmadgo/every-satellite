// Takes the README pictures.   npm run shots   (needs Chrome; add names such as "-- hubble" to take only those)
const run = require('./page.cjs');
// Goes to a satellite, first moving time to shortly after it comes out of Earth's shadow.
const close = (g, name) => g.evaluate(async name => {
  let dark = false; const i = app.sats.findIndex(s => s.name === name || s.model === name), from = app.t, w = ms => new Promise(r => setTimeout(r, ms));
  app.select(app.sats[i].name, false);
  for (let k = 0; k < 30; k++) { app.setTime(from + k * 4 * 6e4); await w(250); const lit = /In sunlight/.test(document.getElementById('card').textContent); if (lit && dark) { app.setTime(app.t + 12 * 6e4); break; } dark ||= !lit; }
  await w(400); app.select(app.sats[i].name, true);
}, name);
const pick = (g, n) => g.evaluate(n => [...document.querySelectorAll('#cats button')].find(b => b.textContent.startsWith(n)).click(), n);
const film = async (g, w, t) => { await g.evaluate('globe.lesson(1)'); await w(2200); await g.$eval('.film input', (e, t) => { e.value = t; e.oninput(); }, t); await w(1800); };
const lesson = async (g, w, i, k) => { await g.evaluate(i => globe.lesson(i), i); await w(2500); await g.evaluate(k => document.querySelectorAll('#lbody .chips button')[k].click(), k); await w(3500); };
const jobs = [
  ['earth', async () => { }],
  ['station', (g, w) => close(g, 'ISS (ZARYA)').then(() => w(7000))],
  ['tiangong', (g, w) => close(g, 'CSS (TIANHE)').then(() => w(4800))],
  ['hubble', (g, w) => close(g, 'HST').then(() => w(4800))],
  ['starlink', (g, w) => close(g, 'st2').then(() => w(4800))],
  ['starlinks', (g, w) => pick(g, 'Starlink').then(() => w(1800))],
  ['navigation', (g, w) => pick(g, 'Navigation').then(() => w(2500))],
  ['lesson-launch', (g, w) => film(g, w, 6.1)],
  ['lesson-impact', async (g, w) => { await g.evaluate('globe.lesson(9)'); await w(2200); await g.$eval('.film input', e => { e.value = 15.4; e.oninput(); }); await w(700); }],
  ['lesson-nose', (g, w) => film(g, w, 28)],
  ['lesson-release', (g, w) => film(g, w, 63)],
  ['lesson-crash', async (g, w) => { await g.evaluate('globe.lesson(9)'); await w(2200); await g.evaluate(() => document.querySelectorAll('.chips button')[3].click()); await w(3500); }],
  ['debris', async (g, w) => { await g.click('#debris'); await w(1200); }],
  ['lesson-air', (g, w) => lesson(g, w, 2, 1)],
  ['lesson-orbit', (g, w) => lesson(g, w, 0, 3)]];
const only = process.argv.slice(2);
run(jobs.filter(j => !only.length || only.includes(j[0])).map(([n, f]) => [n, async (g, w) => { await g.evaluate("globe.full = true"); await f(g, w); await g.screenshot({ path: `${__dirname}/${n}.jpg`, type: 'jpeg', quality: 86 }); }])).then(process.exit);
