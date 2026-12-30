// Hand the measured joints of the bodies to Blender, which binds the skin to them.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BODIES } from './bodies.mjs';
import { jointsOf } from './joints.mjs';
import { WORK } from './originals.mjs';

const blender = process.env.BLENDER ?? 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe';
const asked = process.argv.slice(2);
const files = [];
for (const id of asked.length ? asked : Object.keys(BODIES)) {
  const bones = join(WORK, `${id}.bones.json`);
  writeFileSync(bones, JSON.stringify(jointsOf(id)));
  files.push(join(WORK, `${id}.glb`), bones);
}
const args = [
  '-b',
  '--factory-startup',
  '--python-exit-code',
  '1',
  '-P',
  join(import.meta.dirname, 'weigh.py'),
  '--',
  ...files,
];
const said = execFileSync(blender, args, { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
console.log(
  said
    .split('\n')
    .filter((l) => /BOUND|Error|failed|Warning/.test(l))
    .join('\n'),
);
