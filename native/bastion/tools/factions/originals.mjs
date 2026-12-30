// Where the Tripo originals of the factions lie (outside Git) and what is known about each: task, size, triangles.
import { readFileSync as read } from 'node:fs';
import { join } from 'node:path';

const art = process.env.RAW_ART ?? 'D:/w3cdev-art';
const { models } = JSON.parse(read(join(art, 'factions-1230/models.json'), 'utf8'));
/** Results between the steps: thinned, weighed. */
export const WORK = process.env.WORK ?? join(art, 'factions-1230/work');
/** The row of the manifest about one of them. */
export function raw(id) {
  const { task, ...known } = models[id];
  return { file: `${id}.glb`, ...known, path: `tripo/${task}/${id}.glb` };
}
export const task = (id) => models[id].task;
export const original = (id) => join(art, raw(id).path);
