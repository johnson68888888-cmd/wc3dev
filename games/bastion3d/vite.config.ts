// Vite build of this game into dist/ (shared config from @wc3dev/devtools/vite): the page, its models beside it. The
// review builds are opened straight from disk: `buildings` carries its models, the lab (--mode model-lab) reads them
// from scripts beside it, as a page on disk may not fetch.
import { gameConfig } from '@wc3dev/devtools/vite';
import { defineConfig, type Plugin } from 'vite';

/** Wraps every model beside the page in a script (src/render/script-files.ts). */
function modelScripts(): Plugin {
  return {
    name: 'bastion3d-model-scripts',
    enforce: 'post',
    transformIndexHtml: (html) => html.replace('正在启动登录器…', '正在打开测试地图…'),
    generateBundle(_, bundle) {
      for (const [key, file] of Object.entries(bundle)) {
        if (file.type !== 'asset' || !/\.(glb|lod)$/.test(key)) continue;
        const data = `data:application/octet-stream;base64,${Buffer.from(file.source).toString('base64')}`;
        const name = key.slice(key.lastIndexOf('/') + 1);
        delete bundle[key];
        this.emitFile({ type: 'asset', fileName: `${key}.js`, source: `labFile("${name}","${data}")` });
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  if (mode !== 'model-lab')
    return gameConfig(import.meta.dirname, mode === 'production' ? /\.(glb|lod|mp3)$/ : undefined);
  const config = gameConfig(import.meta.dirname, /\.(glb|lod)$/, '测试地图');
  return { ...config, plugins: [...(config.plugins ?? []), modelScripts()] };
});
