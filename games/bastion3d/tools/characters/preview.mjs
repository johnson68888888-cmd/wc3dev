// Build a portable art review with the game's pose shaders and the selected local GLBs.
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'vite';
import { figures } from './profiles.mjs';

const runtime = path.resolve(process.argv[2]);
const local = (name) => path.join(import.meta.dirname, name);
const inputs = JSON.parse(fs.readFileSync(path.join(runtime, '../inputs.json'), 'utf8'));
const models = {};
for (const { id, name, title } of inputs) {
  if (!Object.hasOwn(figures, id)) continue;
  const file = path.join(runtime, 'packed', `${figures[id][0]}.glb`);
  if (!fs.existsSync(file)) continue;
  models[id] = { name, title, url: `data:model/gltf-binary;base64,${fs.readFileSync(file).toString('base64')}` };
}
if (!Object.keys(models).length) throw Error('Pack at least one actor first');
const [bundle] = await build({
  configFile: false,
  resolve: { alias: [{ find: /^three$/, replacement: 'three/webgpu' }] },
  plugins: [
    {
      name: 'local-dragon',
      enforce: 'pre',
      resolveId(s) {
        if (s.endsWith('frost-wyrm.glb?url')) return '\0wyrm';
      },
      load(id) {
        if (id === '\0wyrm')
          return 'export default JSON.parse(document.getElementById("actors").textContent)["09B"]?.url';
      },
    },
  ],
  build: {
    write: false,
    lib: { entry: local('stage.mjs'), formats: ['es'], fileName: 'review' },
    target: 'esnext',
    minify: true,
  },
});
const html = fs
  .readFileSync(local('stage.html'), 'utf8')
  .replace('"__DATA__"', () => JSON.stringify(models).replaceAll('<', '\\u003c'))
  .replace('/*__CODE__*/', () => bundle.output[0].code.replaceAll('</script', '<\\/script'));
fs.writeFileSync(path.join(runtime, '动作预览.html'), html);
