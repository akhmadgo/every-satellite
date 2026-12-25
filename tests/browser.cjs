// Clicks through the page in Chrome.   npm run test:browser
const run = require('../docs/page.cjs'), must = (ok, what) => { if (!ok) throw new Error(what); };
const state = g => g.evaluate(() => ({ mode: app.mode, card: !card.hidden, name: card.querySelector('h2')?.textContent, count: document.getElementById('count').textContent }));
const pick = (g, n) => g.evaluate(n => [...document.querySelectorAll('#cats button')].find(b => b.textContent.startsWith(n)).click(), n);
run([
  ['every satellite is loaded', async g => must(/^1\d,\d{3} working/.test((await state(g)).count), (await state(g)).count)],
  ['a satellite opens up close and closes again', async (g, w) => { await g.evaluate('void app.select("CSS (TIANHE)",true)'); await w(4500); let s = await state(g); must(s.mode === 'near' && s.card && /TIANHE/.test(s.name), JSON.stringify(s)); await g.click('#close'); await w(2500); s = await state(g); must(s.mode === 'earth' && !s.card, JSON.stringify(s)); }],
  ['picking a type leaves the close-up', async (g, w) => { await g.evaluate('void app.select("CSS (TIANHE)",true)'); await w(4500); await pick(g, 'Starlink'); await w(2500); const s = await state(g); must(s.mode === 'earth' && !s.card && /^Showing/.test(s.count), JSON.stringify(s)); }],
  ['search finds the space station', async (g, w) => { await g.type('#q', 'zarya'); await w(600); must(/ISS/.test(await g.$eval('#list', e => e.textContent)), 'not in the list'); }],
  ['the time bar moves time', async (g, w) => { const a = await g.evaluate('app.t'); const r = await (await g.$('#slide')).boundingBox(); await g.mouse.click(r.x + 20, r.y + r.height / 2); await w(700); must(await g.evaluate('app.t') < a - 36e5, 'time did not move back'); }],
]).then(async f => { f += await run([['the page fits a phone', async g => must(await g.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'it scrolls sideways')]], 400, 800); console.log(f ? `${f} failed` : 'PASS'); process.exit(f ? 1 : 0); });
