// Loaded into each native test process (`--import`, vitest.config.ts): a test file's source is its bundle.
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bundleName } from './test-name.ts';

const dir = new URL(import.meta.url).searchParams.get('dir') ?? '';
registerHooks({
  load(url, context, next) {
    if (!/\.test\.ts(\?|$)/.test(url)) return next(url, context);
    const file = path.relative('.', fileURLToPath(url)).replaceAll('\\', '/');
    const bundle = path.join(dir, bundleName(file));
    if (!existsSync(bundle)) return next(url, context);
    const source = `import ${JSON.stringify(pathToFileURL(bundle).href)};`;
    return { format: 'module', source, shortCircuit: true };
  },
});
