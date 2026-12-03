// serve.js - tiny static server for web/ demos. Wraps artifact-style pages (no <html>) in a skeleton like the Artifact host does.
// usage: node web/serve.js [port]   then open http://localhost:<port>/boss/boss.html
// Dev snapshots: POST /__snap?name=<n> with a PNG data URL body -> web/.snaps/<n>.png (see lib/snap.js).
const http = require('http');
const fs = require('fs');
const path = require('path');
const root = __dirname;
const port = Number(process.argv[2]) || 8765;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css' };
http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (req.method === 'POST' && url === '/__snap') {
    const name = (new URL(req.url, 'http://x').searchParams.get('name') || 'snap').replace(/[^\w.-]/g, '_');
    const chunks = []; req.on('data', c => chunks.push(c)); req.on('end', () => {
      const b64 = Buffer.concat(chunks).toString().replace(/^data:image\/\w+;base64,/, '');
      const dir = path.join(root, '.snaps'); fs.mkdirSync(dir, { recursive: true }); const out = path.join(dir, name + '.png');
      fs.writeFileSync(out, Buffer.from(b64, 'base64')); res.writeHead(200); res.end(out);
    }); return;
  }
  if (url === '/bastion3d/' || url === '/bastion3d') {
    let html;
    try { delete require.cache[require.resolve('./bastion3d/build.js')]; html = require('./bastion3d/build.js').assemble(); }
    catch (e) { res.writeHead(500); return res.end(String(e.stack || e)); }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>' + html + '</body></html>');
  }
  const file = path.join(root, url === '/' ? 'boss/boss.html' : url);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  let body = fs.readFileSync(file);
  const ext = path.extname(file);
  if (ext === '.html' && !/^\s*<!doctype/i.test(body.toString('utf8', 0, 64))) {
    body = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>' + body + '</body></html>';
  }
  res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(body);
}).listen(port, () => console.log(`serving ${root} on http://localhost:${port}/`));
