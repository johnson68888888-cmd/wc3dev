// node games/bastion3d/tools/i18n.ts: lists t`…` keys that have no English yet and English entries no source uses.
import { EN } from '../src/i18n/en/index.ts';
import { textFiles } from '../src/i18n/text-files.ts';

const files = textFiles();
const used = new Set(files.flatMap((f) => f.keys));
const missing = files.flatMap((f) => f.keys.filter((k) => EN[k] === undefined).map((k) => `${f.file}  ${k}`));
const unused = Object.keys(EN).filter((k) => !used.has(k));
const bare = files.flatMap((f) => f.bare.map((b) => `${f.file}:${b.line}  ${b.text}`));
console.log(
  `${used.size} keys, ${missing.length} without English, ${unused.length} unused (ids shown through tr included)`,
);
for (const m of [...new Set(missing)]) console.log(`missing  ${m}`);
for (const u of unused) console.log(`unused   ${u}`);
for (const b of bare) console.log(`bare     ${b}`);
