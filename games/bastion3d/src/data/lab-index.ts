// Which lab page has an exhibit: an address such as #<exhibit> opens it there.
import { ARCANE } from './arcane-lab.ts';
import { NATURES } from './calamity-natures.ts';
import { FLAME_AURA } from './caldera.ts';
import { CANYON_MODELS } from './canyon-lab.ts';
import { COURT_STATS } from './court-wild.ts';
import { LAB_KEYS, LAB_PAGES, type LabPage } from './lab-pages.ts';
import { HOST } from './legion.ts';
import { shelvesOf } from './model-lab.ts';
import { CAMPS_ON_PARADE } from './parade.ts';
import { SKY } from './sky-lab.ts';
import { THORNWOOD_MODELS } from './thornwood-lab.ts';
import { ARMS, HALLS } from './tide-lab.ts';

const names = (rows: object): string[] => Object.values(rows).map((r: { name: string }) => r.name);
const paraded = (side: keyof typeof CAMPS_ON_PARADE): string[] =>
  CAMPS_ON_PARADE[side].zones.flatMap((zone) => zone.posts.map((p) => p.name));
/** Exhibits by page. */
const SHOWN: Readonly<Partial<Record<LabPage, readonly string[]>>> = {
  canyon: [...names(CANYON_MODELS), FLAME_AURA.name],
  thornwood: names(THORNWOOD_MODELS),
  human: paraded('human'),
  legion: [...paraded('legion'), ...HOST.filter((h) => h.boss).map((h) => `${h.name}·培育`)],
  wild: shelvesOf('wild').flatMap((s) => s.items.map((i) => i.name)),
  tide: [...names(HALLS), ...names(ARMS), ...names(COURT_STATS)],
  sky: names(SKY),
  calamity: names(NATURES),
  arcane: names(ARCANE),
};
export const LAB_INDEX: Readonly<Record<string, string>> = Object.fromEntries(
  LAB_KEYS.flatMap((page) => [LAB_PAGES[page], ...(SHOWN[page] ?? [])].map((name) => [name, LAB_PAGES[page]])),
);
