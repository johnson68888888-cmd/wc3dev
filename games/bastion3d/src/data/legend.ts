// Legendary effects: every orange item rolls one, on that legend's fixed base. Balance changes go here.

import { t } from '../i18n/t.ts';
import type { GearKey } from './affixes.ts';

/** A legend: its item name and gear base; the rest are its effect's numbers (hud/describe.ts words them). */
export interface LegendDef {
  name: string;
  base: GearKey;
}
const COMMON = ['solar', 'raven', 'lion', 'wing', 'rampart', 'dusk', 'legate', 'laurel', 'dread'] as const;
const LEGEND_TABLE = {
  quake: { name: t`震山锤`, base: 'hammer', dmg: 16 },
  bastion: { name: t`回春壁垒`, base: 'shield', heal: 180 },
  tempest: { name: t`引雷剑`, base: 'longsword', jumps: 3, r: 5, dmg: 45 },
  gale: { name: t`追风靴`, base: 'boots', r: 3, dmg: 75 },
  rime: { name: t`寒潮巨剑`, base: 'greatsword', slow: 2, dmg: 12 },
  glacier: { name: t`冰裂护符`, base: 'amulet', r: 4, dmg: 65 },
  /** a landed hero shot may arc lightning: `jumps` times to the nearest new zombie within r m, dmg each */
  thunder: { name: t`雷鸣长弓`, base: 'bow', chance: 0.15, jumps: 4, r: 6, dmg: 60 },
  /** pierce also fires an arrow `angle` degrees to each side, dealing `dmg` × the pierce damage */
  split: { name: t`裂空箭袋`, base: 'quiver', angle: 15, dmg: 0.7 },
  /** a flare patch leaves burning ground when it ends: dps for dur s, same radius */
  ember: { name: t`余烬之心`, base: 'amulet', dur: 6, dps: 15 },
  /** a zombie the hero kills may burst: dmg to every zombie within r m */
  corpse: { name: t`尸爆指环`, base: 'ring', chance: 0.25, r: 3, dmg: 80 },
  /** dawn's cooldown is `cd` s shorter; for `ward` s after dawn the hero takes `take` × damage */
  dawnplate: { name: t`黎明圣铠`, base: 'mail', cd: 15, ward: 5, take: 0.5 },
  /** every shot of a soldier inside the hero's aura heals it by heal */
  cloak: { name: t`守夜人披风`, base: 'mail', heal: 2 },
  solar: { name: t`曜阳之盾`, base: 'shield', one: 'armor', v: 5, two: 'hp', w: 110, desc: t`护甲 +5，生命 +110` },
  raven: { name: t`夜鸦之翳`, base: 'shield', one: 'evade', v: 0.07, two: 'agi', w: 4, desc: t`闪避 +7%，敏捷 +4` },
  lion: { name: t`赤狮重铠`, base: 'mail', one: 'hp', v: 280, two: 'str', w: 5, desc: t`生命 +280，力量 +5` },
  wing: { name: t`风神行靴`, base: 'boots', one: 'spd', v: 0.85, two: 'rate', w: 0.06, desc: t`移速 +0.85，攻速 +6%` },
  rampart: { name: t`城塞胫甲`, base: 'greaves', one: 'str', v: 8, two: 'armor', w: 3, desc: t`力量 +8，护甲 +3` },
  dusk: {
    name: t`暮影刀靴`,
    base: 'boots',
    one: 'crit',
    v: 0.06,
    two: 'evade',
    w: 0.04,
    desc: t`暴击率 +6%，闪避 +4%`,
  },
  legate: { name: t`元帅战盔`, base: 'helm', one: 'main', v: 7, two: 'hp', w: 120, desc: t`主属性 +7，生命 +120` },
  laurel: { name: t`翡翠月桂`, base: 'helm', one: 'int', v: 8, two: 'rate', w: 0.07, desc: t`智力 +8，攻速 +7%` },
  dread: {
    name: t`夜魇面甲`,
    base: 'helm',
    one: 'critMul',
    v: 0.45,
    two: 'dmg',
    w: 9,
    desc: t`暴击伤害 +45%，攻击 +9`,
  },
  rift: { name: t`裂地战靴`, base: 'boots', dur: 3, slow: 0.4 },
  resolve: { name: t`不屈之冠`, base: 'helm', minLv: 1 },
  cyclone: { name: t`风暴之心`, base: 'amulet', step: 0.2, max: 2 },
  mirror: { name: t`镜刃`, base: 'longsword', pct: 0.6, delay: 0.23, r: 1.8 },
  marrow: { name: t`霜骨之冠`, base: 'helm', dur: 0.6 },
  drake: { name: t`龙息护符`, base: 'amulet', dur: 4, slow: 0.5 },
} as const satisfies Record<string, LegendDef & Record<string, number | string>>;
export type LegendKey = keyof typeof LEGEND_TABLE;
export const LEGEND: typeof LEGEND_TABLE = LEGEND_TABLE;
export const WISH_WEIGHT = 3;
export const SIGNATURE = {
  watcher: ['thunder', 'split', 'ember', 'dawnplate'],
  iron: ['quake', 'bastion', 'rift', 'resolve'],
  blademaster: ['tempest', 'gale', 'cyclone', 'mirror'],
  lichking: ['rime', 'glacier', 'marrow', 'drake'],
} as const satisfies Record<string, readonly LegendKey[]>;
const pool = (kind: keyof typeof SIGNATURE): readonly LegendKey[] => [...SIGNATURE[kind], 'corpse', 'cloak', ...COMMON];
export const LEGEND_POOL = {
  watcher: pool('watcher'),
  iron: pool('iron'),
  blademaster: pool('blademaster'),
  lichking: pool('lichking'),
};
export const LEGEND_KEYS = Object.keys(LEGEND_TABLE) as LegendKey[];
