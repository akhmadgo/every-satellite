// A tiny web server for playing locally. node tools/serve.cjs [port]
const http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), port = +process.argv[2] || 8080;
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', jpg: 'image/jpeg' };
http.createServer((req, res) => {
  let u; try { u = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end(); }
  const file = path.join(root, u === '/' ? 'index.html' : u);
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'content-type': types[file.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`Open http://127.0.0.1:${port}`));
