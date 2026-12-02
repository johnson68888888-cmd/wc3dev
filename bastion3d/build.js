// build.js - assemble page.html + src/*.js (sorted by name, one shared module scope) into one artifact page.
// usage: node web/bastion3d/build.js            -> web/bastion3d/dist/bastion3d.html
// module use (serve.js): require('./build.js').assemble()
const fs = require('fs');
const path = require('path');
const dir = __dirname;

function assemble() {
  const page = fs.readFileSync(path.join(dir, 'page.html'), 'utf8');
  const files = fs.readdirSync(path.join(dir, 'src')).filter(f => f.endsWith('.js')).sort();
  const src = files.map(f => `// ===== src/${f} =====\n` + fs.readFileSync(path.join(dir, 'src', f), 'utf8')).join('\n');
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
