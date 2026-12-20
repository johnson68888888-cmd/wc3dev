// Vite build of this game into dist/ (shared config from @wc3dev/devtools/vite): the page, its models beside it. The
// review builds (--mode model-lab / buildings) are one HTML file each, opened straight from disk.
import { gameConfig } from '@wc3dev/devtools/vite';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) =>
  gameConfig(import.meta.dirname, mode === 'production' ? /\.(glb|lod|mp3)$/ : undefined),
);
