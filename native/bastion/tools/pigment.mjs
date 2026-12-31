// Use the colour of the master mesh where the production skin was packed at a quarter of its area.
// Preserve the cast's dye and glow rules. Where the layout changed, replace all its maps together.
import { closeSync, openSync, readFileSync as read, readSync, statSync } from 'node:fs';
import { pictures } from './factions/bake.mjs';
import { paints, stain } from './gloves.mjs';
import { load, save } from './trees-pixels.mjs';

// The king has fresh charts, including the eyes and the light behind his ribs. Other rigs and their
// independently mounted tools keep the original emission masks. The ranger keeps her plain outer cape.
export const masters = new Map();
function layers(group, id, widths) {
  const path = 'art/' + group + '/' + id + '/detail/pigment';
  for (const [i, size] of widths.entries()) {
    const tail = ['', '-n', '-orm', '-lit'][i];
    masters.set(id + tail, [path + tail + (tail === '-lit' ? '.png' : '.jpg'), size]);
  }
}
layers('units', 'plague-king', [2048, 2048, 1536, 1024]);
for (const id of ['ranger', 'iron-guard', 'ghoul', 'blademaster', 'frost-knight'])
  layers('units', id, [2048, 2048, 1024]);
for (const id of ['iron-shield', 'iron-hammer', 'ranger-bow', 'blade-sword', 'frost-sword'])
  layers('props', id, [1536, 1024, 1024]);
// The calamities stand alone on the field and fill the screen (regal.mjs).
for (const id of ['K24', 'M33', 'N01', 'N02', 'R01', 'V12', 'V13']) layers('calamity', id, [4096, 4096, 2048]);
// The heads of the queens have a square of their own to the right of the gown (visage.mjs).
for (const id of ['V12', 'V13'])
  for (const tail of ['', '-n', '-orm']) masters.get(id + tail).push(`art/calamity/${id}/detail/visage${tail}.jpg`);

const when = (file) => statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0;
// Repaint only the three reserved charts, on the master maps with their original finish elsewhere.
for (const key of paints) {
  if (key === 'horde-U05') {
    const folder = 'art/legion/' + key.slice(6) + '/';
    masters.set(key, [folder + 'detail/pigment.jpg', 1536]);
    masters.set(key + '-n', [folder + 'Normal-1.png', 1024]);
    masters.set(key + '-orm', [folder + 'MetallicRoughness-2.png', 1024]);
    continue;
  }
  const id = key.replace('visitor-arc-', 'arcane/').replace('visitor-', 'tide/');
  const wide = id === 'arcane/F1' || id === 'tide/QE';
  for (const [kind, name] of [
    ['', 'baseColor'],
    ['-n', 'normal'],
    ['-orm', 'metallicRoughness'],
  ]) {
    const source = 'art/' + id + '/' + name;
    const file = source + (when(source + '.png') ? '.png' : '.jpeg');
    masters.set(key + kind, [file, !kind || wide ? 2048 : 1024]);
  }
}
const pigmentAge = Math.max(when(import.meta.filename), when(new URL('./gloves.mjs', import.meta.url)));
function width(path) {
  if (!when(path)) return 0;
  const file = openSync(path, 'r');
  const b = Buffer.alloc(4);
  try {
    readSync(file, b);
  } finally {
    closeSync(file);
  }
  return b.readUInt32LE(0);
}

/** Two square pictures as one, side by side. */
function paired(left, right, size) {
  const row = 4 * size;
  const out = Buffer.alloc(2 * row * size);
  for (let y = 0; y < size; y++) {
    left.copy(out, 2 * row * y, row * y, row * (y + 1));
    right.copy(out, 2 * row * y + row, row * y, row * (y + 1));
  }
  return out;
}

export function pigment(dst) {
  const pending = [];
  function paint(key, file, size, beside) {
    const output = dst + key;
    const age = Math.max(statSync(file).mtimeMs, beside ? statSync(beside).mtimeMs : 0, pigmentAge);
    const wide = beside ? 2 * size : size;
    const made = output + '.bc7';
    if (when(made) >= age && width(made) === wide) return;
    if (when(output + '.png') < age) {
      const own = stain(key, load(file, size), size);
      save(output + '.png', beside ? paired(own, load(beside, size), size) : own, wide, size);
    }
    pending.push(key);
  }
  const army = JSON.parse(read('native/bastion/data/bake/actors.json'));
  for (const { key, url } of army.media) {
    if (!/^(tide\/(T1|PB|HB|C2|JA)|arcane\/(E|U)\d\d[A-Z]?)$/.test(url)) continue;
    if (masters.has(key)) continue;
    const path = 'art/' + url + '/baseColor';
    paint(key, path + (when(path + '.png') ? '.png' : '.jpeg'), 2048);
  }
  for (const id of ['H01', 'H02', 'H03', 'H04']) paint('horde-' + id, 'art/legion/' + id + '/color-0.jpeg', 2048);
  legion(paint);
  for (const [key, row] of masters) paint(key, ...row);
  for (const row of pictures()) paint(...row);
  return pending;
}

function legion(paint) {
  for (const family of ['B', 'U', 'S', 'E']) stripe(paint, family);
}
function stripe(paint, family) {
  for (let i = 1; i <= 6; i++) {
    const id = family + '0' + i;
    const file = 'art/legion/' + id + '/detail/pigment.jpg';
    const site = family === 'B' || (i % 2 === 1 && family !== 'U');
    paint((site ? 'colony-' : 'horde-') + id, file, site ? 2048 : 1536);
    if (['S01', 'S03'].includes(id)) paint('director-' + id, file, 2048);
  }
}
