// Read and write core rows with the pose rate and precision used by the move tables.
import fs from 'node:fs';

const DIR = 'native/bastion/data/core/';
export const RATE = 10;
export const round = (v) => +v.toFixed(4);
export const lines = (file) =>
  fs
    .readFileSync(DIR + file, 'utf8')
    .trim()
    .split('\n');
export const save = (file, rows) => fs.writeFileSync(DIR + file, `${rows.join('\n')}\n`);

export function signsOf(module) {
  const source = fs.readFileSync(`native/bastion/src/deeds/${module}.rs`, 'utf8');
  return source.match(/pub enum Sign \{([^}]*)\}/)[1];
}
