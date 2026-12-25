// Shared by the pictures and the browser test: serves the folder and opens it in Chrome.
const p = require('puppeteer-core'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const types = { html: 'text/html', js: 'text/javascript', jpg: 'image/jpeg' }, wait = ms => new Promise(r => setTimeout(r, ms));
module.exports = async (jobs, width = 1280, height = 720) => {
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0], f = path.join(root, u === '/' ? 'index.html' : u); if (!f.startsWith(root + path.sep) || !fs.existsSync(f)) { r.writeHead(u === '/favicon.ico' ? 204 : 404); return r.end(); } r.writeHead(200, { 'content-type': types[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const b = await p.launch({ channel: 'chrome', args: process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : [] }); let failed = 0;
  try {
    for (const [name, f] of jobs) {
      const g = await b.newPage(), errors = []; await g.setViewport({ width, height }); g.on('pageerror', e => errors.push(e.message)); g.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      try { await g.goto(`http://127.0.0.1:${srv.address().port}/`); await g.waitForFunction('document.getElementById("load").classList.contains("off")', { timeout: 40000 }); await wait(800); await f(g, wait); if (errors.length) throw new Error(errors.join(' | ')); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, e.message.slice(0, 300)); }
      await g.close();
    }
  } finally { await b.close(); srv.close(); }
  return failed;
};
