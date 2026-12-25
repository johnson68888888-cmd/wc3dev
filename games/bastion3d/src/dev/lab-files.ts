// The models of the houses with a page of their own: each set is read once, by its page or ahead of it.
import { loadArcane } from '../arcane/files.ts';
import { loadCalamities } from '../calamity/files.ts';
import { DUTY } from '../data/duty.ts';
import { COLONY_KEYS } from '../data/horde-sites.ts';
import { HOST, HOST_WEAPONS } from '../data/legion.ts';
import { RISE } from '../data/rise.ts';
import { hostAsset } from '../legion/assets.ts';
import { relicIds } from '../legion/birth.ts';
import { loadSky } from '../sky/files.ts';
import { loadTide } from '../tide/files.ts';
import { askedName, pageOf } from './lab-address.ts';

/** A match fetches each of the legion's models only when it first shows; here all are asked for at once. */
async function loadLegion(): Promise<void> {
  const files = HOST.flatMap((u) => [u.id, u.site ?? u.id, HOST_WEAPONS[u.id] ?? u.id]);
  files.push(...COLONY_KEYS, ...relicIds, ...Object.keys(RISE).map((id) => `${id}R`));
  for (const [id, { gear }] of Object.entries(DUTY)) files.push(id, ...gear.map((g) => g.id));
  while (files.filter((id) => !hostAsset(id)).length) await new Promise((done) => setTimeout(done, 50));
}
const SETS = {
  legion: loadLegion,
  arcane: () => loadArcane(),
  calamity: () => loadCalamities(),
  sky: () => loadSky(),
  tide: () => loadTide(),
} as const;
type House = keyof typeof SETS;
const read = new Map<House, Promise<void>>();
export function houseFiles(key: House): Promise<void> {
  const files = read.get(key) ?? SETS[key]();
  read.set(key, files);
  return files;
}
/** One set after the other while the first page is looked at. */
export async function readAhead(): Promise<void> {
  for (const key of Object.keys(SETS) as House[]) await houseFiles(key);
}
/** The set of the page the address names, while the engine starts. */
export function readFirst(): void {
  const page = pageOf(askedName());
  if (page in SETS) void houseFiles(page as House);
}
