// Which lab page has an exhibit: the index sends a link such as bastion3d.html#<exhibit> there.
import { ARCANE } from './arcane-lab.ts';
import { NATURES } from './calamity-natures.ts';
import { FLAME_AURA } from './caldera.ts';
import { CANYON_MODELS } from './canyon-lab.ts';
import { COURT_STATS } from './court-wild.ts';
import { HEROES } from './hero.ts';
import { HELPERS } from './horde-industry.ts';
import { LAB_KEYS, LAB_PAGES, type LabPage } from './lab-pages.ts';
import { HOST } from './legion.ts';
import { SKY } from './sky-lab.ts';
import { THORNWOOD_MODELS } from './thornwood-lab.ts';
import { ARMS, HALLS } from './tide-lab.ts';
import { UDEF } from './units.ts';

const names = (rows: object): string[] => Object.values(rows).map((r: { name: string }) => r.name);
/** Exhibits by page; whatever is not here stands on the first page. */
const SHOWN: Readonly<Partial<Record<LabPage, readonly string[]>>> = {
  canyon: [...names(CANYON_MODELS), FLAME_AURA.name],
  thornwood: names(THORNWOOD_MODELS),
  legion: [...names(HOST), ...HOST.filter((h) => h.boss).map((h) => `${h.name}·培育`), ...names(HELPERS)],
  heroes: Object.values(HEROES).map((h) => UDEF[h.unit].name),
  tide: [...names(HALLS), ...names(ARMS), ...names(COURT_STATS)],
  sky: names(SKY),
  calamity: names(NATURES),
  arcane: names(ARCANE),
};
export const LAB_INDEX: Readonly<Record<string, string>> = Object.fromEntries(
  LAB_KEYS.flatMap((page) => [LAB_PAGES[page], ...(SHOWN[page] ?? [])].map((name) => [name, LAB_PAGES[page]])),
);
