// Legendary effects: every orange item rolls one, on that legend's fixed base. Balance changes go here.
import type { GearKey } from './affixes.ts';

/** A legend: its item name and gear base; the rest are its effect's numbers (hud/describe.ts words them). */
export interface LegendDef {
  name: string;
  base: GearKey;
}
const LEGEND_TABLE = {
  /** a landed hero shot may arc lightning: `jumps` times to the nearest new zombie within r m, dmg each */
  thunder: { name: '雷鸣长弓', base: 'bow', chance: 0.15, jumps: 4, r: 6, dmg: 60 },
  /** pierce also fires an arrow `angle` degrees to each side, dealing `dmg` × the pierce damage */
  split: { name: '裂空箭袋', base: 'amulet', angle: 15, dmg: 0.7 },
  /** a flare patch leaves burning ground when it ends: dps for dur s, same radius */
  ember: { name: '余烬之心', base: 'amulet', dur: 6, dps: 15 },
  /** a zombie the hero kills may burst: dmg to every zombie within r m */
  corpse: { name: '尸爆指环', base: 'ring', chance: 0.25, r: 3, dmg: 80 },
  /** dawn's cooldown is `cd` s shorter; for `ward` s after dawn the hero takes `take` × damage */
  dawnplate: { name: '黎明圣铠', base: 'mail', cd: 15, ward: 5, take: 0.5 },
  /** every shot of a soldier inside the hero's aura heals it by heal */
  cloak: { name: '守夜人披风', base: 'mail', heal: 2 },
} as const satisfies Record<string, LegendDef & Record<string, number | string>>;
export type LegendKey = keyof typeof LEGEND_TABLE;
export const LEGEND: typeof LEGEND_TABLE = LEGEND_TABLE;
export const LEGEND_KEYS = Object.keys(LEGEND_TABLE) as LegendKey[];
