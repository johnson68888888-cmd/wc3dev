// A worktree borrowing installed packages keeps its test and build caches on its own side of the link.
import { lstatSync } from 'node:fs';

export const linked = lstatSync('node_modules').isSymbolicLink();
export const cache = linked ? 'shots/.cache/wc3dev' : 'node_modules/.cache/wc3dev';
