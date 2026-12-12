// Shared Vite config for games: single-file build to <repo>/dist/<name>.html, dev snapshot endpoint.

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { Plugin, UserConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const ROOT = path.resolve(import.meta.dirname, '../..');

/** Dev server: POST /__snap?name=<n> with a PNG data URL body -> <repo>/.snaps/<n>.png (see src/snap.ts). */
function snapEndpoint(): Plugin {
  return {
    name: 'wc3dev-snap',
    configureServer(server) {
      server.middlewares.use('/__snap', (req, res) => {
        const name = (new URL(req.url ?? '', 'http://x').searchParams.get('name') || 'snap').replace(/[^\w.-]/g, '_');
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', () => {
          const b64 = Buffer.concat(chunks)
            .toString()
            .replace(/^data:image\/\w+;base64,/, '');
          const out = path.join(ROOT, '.snaps', `${name}.png`);
          fs.mkdirSync(path.dirname(out), { recursive: true });
          fs.writeFileSync(out, Buffer.from(b64, 'base64'));
          res.end(out);
        });
      });
    },
  };
}

/** Renames the built index.html to <name>.html. */
function rename(name: string): Plugin {
  return {
    name: 'wc3dev-rename',
    enforce: 'post',
    generateBundle(_, bundle) {
      const html = bundle['index.html'];
      if (html) html.fileName = `${name}.html`;
    },
  };
}

/** Short commit hash of the build (the crash report's build id), 'dev' outside a git checkout. */
function buildId(): string {
  try {
    return execSync('git rev-parse --short HEAD', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'dev';
  }
}

/** Vite config for the game in `dir` (pass import.meta.dirname). */
export function gameConfig(dir: string): UserConfig {
  const name = path.basename(dir);
  return {
    root: dir,
    plugins: [viteSingleFile({ removeViteModuleLoader: true }), rename(name), snapEndpoint()],
    build: { outDir: path.join(ROOT, 'dist'), emptyOutDir: false, target: 'esnext', reportCompressedSize: false },
    // module workers: @wc3dev/kernels instantiates its WebAssembly with top-level await
    worker: { format: 'es' },
    define: { __BUILD_ID__: JSON.stringify(buildId()) },
    server: { port: 5173 },
  };
}
