// Vite build of this game into dist/ (shared config from @wc3dev/devtools/vite): the page, its models beside it. The
// review builds are opened straight from disk: `buildings` carries its models, the lab (--mode model-lab) reads them
// from scripts beside it, as a page on disk may not fetch.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { gameConfig } from '@wc3dev/devtools/vite';
import { defineConfig, type Plugin } from 'vite';

/** Wraps models and sound banks beside the page in a script (src/render/script-files.ts). A name tells the content, so
 * what an
 *  earlier build left is kept: a file just written opens slowly, as the system looks it over first. */
function modelScripts(): Plugin {
  let dir = '';
  return {
    name: 'bastion3d-model-scripts',
    enforce: 'post',
    configResolved: (config) => {
      dir = path.resolve(config.root, config.build.outDir);
    },
    transformIndexHtml: (html) => html.replace('正在启动登录器…', '正在打开测试地图…'),
    generateBundle(_, bundle) {
      for (const [key, file] of Object.entries(bundle)) {
        if (file.type !== 'asset' || !/\.(glb|lod|mp3)$/.test(key)) continue;
        delete bundle[key];
        if (existsSync(path.join(dir, `${key}.js`))) continue;
        const data = `data:application/octet-stream;base64,${Buffer.from(file.source).toString('base64')}`;
        const name = key.slice(key.lastIndexOf('/') + 1);
        this.emitFile({ type: 'asset', fileName: `${key}.js`, source: `labFile("${name}","${data}")` });
      }
    },
  };
}

/** What the page fetches when it needs it: all but the launcher's own picture, which the first paint shows. */
const BESIDE = /\.(glb|lod|mp3|jpg)$|(?<!loading-bg|loading-bg-2x)\.webp$/;

export default defineConfig(({ mode }) => {
  if (mode !== 'model-lab') return gameConfig(import.meta.dirname, mode === 'production' ? BESIDE : undefined);
  const config = gameConfig(import.meta.dirname, /\.(glb|lod|mp3)$/, '测试地图');
  return { ...config, plugins: [...(config.plugins ?? []), modelScripts()] };
});
