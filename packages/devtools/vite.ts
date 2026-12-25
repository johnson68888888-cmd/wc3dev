// Shared Vite config for games: one HTML at <repo>/dist/<name>.html, models beside it on request, snapshot endpoint.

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

/**
 * Keeps the files matching `files` out of the HTML: they go to <outDir>/models; older builds' files there are removed
 * (scripts stay: whoever puts them there looks after them).
 */
function modelsBeside(files: RegExp): Plugin {
  return {
    name: 'wc3dev-models',
    enforce: 'post',
    apply: 'build',
    config: () => ({ build: { assetsInlineLimit: (file) => !files.test(file) } }),
    outputOptions: (out) => ({ ...out, assetFileNames: 'models/[name]-[hash][extname]' }),
    writeBundle: {
      order: 'pre',
      handler({ dir }, bundle) {
        const models = path.join(dir ?? '', 'models');
        for (const f of fs.readdirSync(models))
          if (!bundle[`models/${f}`] && !f.endsWith('.js')) fs.rmSync(path.join(models, f));
      },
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

/** Workers only: three's texture transcoder asks for Node's fs and path in a branch no browser takes. */
function noNodeModules(): Plugin {
  return {
    name: 'wc3dev-no-node',
    enforce: 'pre',
    resolveId: (id) => (id === 'fs' || id === 'path' ? '\0none' : undefined),
    load: (id) => (id === '\0none' ? 'export {}' : undefined),
  };
}

/** Vite config for the game in `dir` (pass import.meta.dirname); `beside`: assets the page fetches from dist/models;
 *  `name`: the page's file name. */
export function gameConfig(dir: string, beside?: RegExp, name = path.basename(dir)): UserConfig {
  return {
    root: dir,
    plugins: [
      viteSingleFile({ removeViteModuleLoader: true }),
      ...(beside ? [modelsBeside(beside)] : []),
      rename(name),
      snapEndpoint(),
    ],
    build: { outDir: path.join(ROOT, 'dist'), emptyOutDir: false, target: 'esnext', reportCompressedSize: false },
    define: { __BUILD_ID__: JSON.stringify(buildId()) },
    worker: { plugins: () => [noNodeModules()] },
    server: { port: 5173 },
    preview: { open: `${name}.html` },
  };
}
