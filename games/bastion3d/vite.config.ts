// Vite build of this game into dist/ (shared config from @wc3dev/devtools/vite): the page, its models beside it. The
// review builds (--mode model-lab / buildings) are HTML files that carry their models, opened straight from disk.
import path from 'node:path';
import { gameConfig } from '@wc3dev/devtools/vite';
import { defineConfig, type Plugin } from 'vite';
import { LAB_PAGE, LAB_PAGES, type LabPage, labFile } from './src/data/lab-pages.ts';

/** Leaves the models of the other lab pages out of this one. */
function labModels(page: LabPage): Plugin {
  return {
    name: 'bastion3d-lab-models',
    enforce: 'pre',
    async resolveId(source, importer) {
      const [, asked, query] = /^(.*\.(?:glb|lod))(\?.*)$/.exec(source) ?? [];
      if (!asked || !importer) return;
      const found = await this.resolve(source, importer, { skipSelf: true });
      const file = found?.id.split('?')[0].replaceAll(path.sep, '/');
      return file && labFile(page, file) + query;
    },
  };
}

export default defineConfig(({ mode }) => {
  if (mode !== 'model-lab')
    return gameConfig(import.meta.dirname, mode === 'production' ? /\.(glb|lod|mp3)$/ : undefined);
  const page = (process.env.VITE_LAB_PAGE as LabPage | undefined) ?? LAB_PAGE;
  const config = gameConfig(import.meta.dirname, undefined, LAB_PAGES[page]);
  return { ...config, plugins: [labModels(page), ...(config.plugins ?? [])] };
});
