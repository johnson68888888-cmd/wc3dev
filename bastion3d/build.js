// build.js - assemble page.html + shared web/lib modules (LIBS, in order) + src/*.js (sorted by name), all in one
// module scope, into one artifact page.
// usage: node web/bastion3d/build.js            -> web/bastion3d/dist/bastion3d.html
// module use (serve.js): require('./build.js').assemble()
const fs = require('fs');
const path = require('path');
const dir = __dirname;
const LIBS = ['procgeo', 'kit', 'figure', 'ghost', 'snap']; // web/lib/<name>.js, see web/lib/README.md

function assemble() {
  const page = fs.readFileSync(path.join(dir, 'page.html'), 'utf8');
  const files = fs.readdirSync(path.join(dir, 'src')).filter(f => f.endsWith('.js')).sort();
  const libs = LIBS.map(n => `// ===== lib/${n}.js =====\n` + fs.readFileSync(path.join(dir, '..', 'lib', n + '.js'), 'utf8'));
  const src = libs.concat(files.map(f => `// ===== src/${f} =====\n` + fs.readFileSync(path.join(dir, 'src', f), 'utf8'))).join('\n');
  if (!page.includes('/*@SRC*/')) throw new Error('page.html lacks /*@SRC*/');
  return page.replace('/*@SRC*/', () => src);
}
module.exports = { assemble };

if (require.main === module) {
  const out = path.join(dir, 'dist', 'bastion3d.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const html = assemble();
  fs.writeFileSync(out, html);
  console.log(`wrote ${out} (${(html.length / 1024).toFixed(1)} KB)`);
}
