// The source files whose text players read, and their t`…` keys (text.test.ts, tools/i18n.ts).
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { type Bare, sourceText } from './source-text.ts';

const ROOT = path.resolve(import.meta.dirname, '../../../..');
/**
 * Only developers see these: tools, labs, tests and the tables themselves.
 */
const DEV = [
  /\/dev\//,
  /\.(test|bench|spec)\.tsx?$/,
  /data\/(model-lab|lab-pages|lab-index|parade|canyon-lab|thornwood-lab|tide-lab|debug)\.ts$/,
  /data\/arcane-lab\.ts$/,
  /data\/(sky-lab|sky-war)\.ts$/,
  /data\/calamity-(matriarch|emperor|eclipse|sun|widow|crimson|engine)\.ts$/,
  /\/i18n\//,
  /core\/src\/i18n\.ts$/,
];
/** Han text here is an id shown through tr(): talent names, build tab names and their icon tables. */
const IDS = [/data\/talents\.ts$/, /data\/build-tabs\.ts$/, /hud\/icons\/(skills|art)\.ts$/];

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return walk(p);
    return /\.tsx?$/.test(e.name) ? [p] : [];
  });
}

export type FileText = { file: string; keys: string[]; bare: Bare[] };

/** Every player-facing source file of the game and the packages, relative to the repository. */
export function textFiles(): FileText[] {
  const dirs = ['games/bastion3d/src', ...readdirSync(path.join(ROOT, 'packages')).map((p) => `packages/${p}/src`)];
  return dirs
    .flatMap((d) => walk(path.join(ROOT, d)))
    .map((f) => path.relative(ROOT, f).replace(/\\/g, '/'))
    .filter((f) => !DEV.some((r) => r.test(f)))
    .map((file) => {
      const { keys, bare } = sourceText(readFileSync(path.join(ROOT, file), 'utf8'));
      return { file, keys, bare: IDS.some((r) => r.test(file)) ? [] : bare };
    });
}
