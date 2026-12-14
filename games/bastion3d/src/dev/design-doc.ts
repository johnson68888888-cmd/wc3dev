// The design docs as one text for the tests that check their numbers: DESIGN.md, then each design/*.md it links.
import { readFileSync } from 'node:fs';

const read = (path: string): string => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const index = read('DESIGN.md');

/** design/*.md files in DESIGN.md's table-of-contents order. */
export const DESIGN_PARTS: readonly string[] = [...index.matchAll(/\]\((design\/[\w-]+\.md)\)/g)].map((m) => m[1]);

/** DESIGN.md followed by every part, in order. */
export const DESIGN_MD: string = [index, ...DESIGN_PARTS.map(read)].join('\n');
