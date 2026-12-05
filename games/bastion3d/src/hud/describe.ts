// Building and soldier descriptions built from the data tables, so the numbers in them never go stale.
import { BLD_RULES, type BuildingDef } from '../data/buildings.ts';
import { ECO_TICK } from '../data/game.ts';
import { TRAIN_ORDER, UDEF, type UnitDef } from '../data/units.ts';
import { statLine } from '../upgrade.ts';
import { trainKey } from './hotkeys.ts';

/** Build-bar text for a building type: its note, then weapon, population, income and special rules. */
export function buildingInfo(d: BuildingDef): string {
  const R = BLD_RULES;
  let s = d.note ?? '';
  if (d.range) s += `${statLine(d)}。`;
  if (d.pop) s += `+${d.pop} 人口。`;
  const income = [d.ig ? `+${d.ig} 金` : '', d.iw ? `+${d.iw} 木` : ''].filter(Boolean).join(' ');
  if (income) s += `每 ${ECO_TICK} 秒 ${income}。`;
  if (d.key === 'saw')
    s += `${R.sawReach} 米内每 ${R.treesPerWood} 棵树每 ${ECO_TICK} 秒 +1 木（最多 +${R.sawWood}）。`;
  if (d.key === 'house') s += `被攻破时涌出 ${R.houseZombies} 只行尸。`;
  if (d.key === 'barracks') s += `训练${TRAIN_ORDER.map((k) => `${UDEF[k].name}（${trainKey(k)}）`).join('和')}。`;
  return s;
}

/** One soldier type's weapon. */
export const unitInfo = (d: UnitDef): string => `${statLine(d)}。`;
