// Check native sources without compiling. Updating removes fixed entries and lowers limits in one pass.
import { readFileSync, writeFileSync } from 'node:fs';
import { compare, location, serialize } from './limits.ts';
import { findings } from './rules.ts';
import { parse, read, sources } from './source.ts';

const list = new URL('./limits.txt', import.meta.url);
const update = process.argv.includes('--update');
const files = sources().map((path) => parse(path, read(path)));
if (!files.length) throw new Error('No native sources found');
const hits = findings(files);
if (process.argv.includes('--list')) for (const hit of hits) console.log(location(hit), hit.size);
const errors = compare(hits, readFileSync(list, 'utf8'), update);
if (errors.length) {
  console.error(errors.join('\n'));
  console.error('Fix new or growing violations. After reductions run node scripts/native/check.ts --update');
  process.exitCode = 1;
} else {
  if (update) writeFileSync(list, serialize(hits));
  console.log(`Native rules passed for ${files.length} files with ${hits.length} listed exceptions`);
}
