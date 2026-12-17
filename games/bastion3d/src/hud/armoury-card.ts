// Research, cancellation and legion smelting on the existing barracks and command centre cards.
import { legionCheck } from '../buildings/armoury.ts';
import type { Building } from '../buildings/buildings.ts';
import { techCheck, techCost } from '../buildings/research.ts';
import { finalStudy, researchAt } from '../buildings/research-state.ts';
import { type ForgeTrack, LEGION, MATS } from '../data/forge.ts';
import {
  TECH_BONUS as B,
  type Branch,
  branchLevel,
  SPECIALTY,
  TECH_DEF,
  TECH_MAX,
  TECH_TIME,
  type TechKey,
} from '../data/research.ts';
import { command } from '../sim/commands.ts';
import { costText } from '../sim/cost-text.ts';
import { G } from '../sim/game-state.ts';
import { reasonKey, reasonText } from '../sim/reason.ts';
import { report } from './actions.ts';
import type { CardCmd } from './card-cmd.ts';
import { pctOf } from './format.ts';

function effect(key: TechKey, level: number, pick?: Branch): string {
  const a = branchLevel(level, pick, 0);
  const b = branchLevel(level, pick, 1);
  if (key === 'weapon')
    return `全军与防御塔伤害 +${pctOf(B.weaponDmg[a])}${pick === 1 ? `，攻速 +${pctOf(B.speed)}` : ''}`;
  if (key === 'armor') return `士兵护甲 +${B.armorAdd[a]}，生命 +${pctOf(B.armorHp[b])}`;
  return `建筑生命 +${pctOf(B.fortHp[a])}，防御塔射程 +${B.fortRange[b]} 米`;
}

function study(b: Building, key: TechKey, pick?: Branch): CardCmd {
  const d = TECH_DEF[key];
  const lv = G.tech[key];
  const cost = techCost(key);
  const cmd = { t: 'research', key, id: b.id, pick } as const;
  const block = cost ? techCheck(cmd) : '';
  const poor = reasonKey(block) === 'noRes';
  const need = cost ? reasonText(block) : '已满级';
  const branch = pick ?? G.spec[key];
  const name = branch === undefined ? `${d.name} ${lv}/${TECH_MAX}` : SPECIALTY[key][branch];
  const level = cost ? lv + 1 : lv;
  const tip = `${d.name} ${level} 级 · ${effect(key, level, branch)}`;
  const choice = pick === undefined ? '' : `，放弃${SPECIALTY[key][pick === 0 ? 1 : 0]}`;
  return {
    act: 'research',
    icon: d.icon,
    name,
    key: '',
    tip: cost ? `${tip}。研发 ${TECH_TIME} 秒${choice}` : tip,
    run: () => report(command(cmd)),
    cost: cost ?? undefined,
    poor,
    state: poor ? 'poor' : undefined,
    disabled: !!need,
    need,
    data: { 'data-tech': key },
  };
}

export function studies(b: Building, key: TechKey): CardCmd[] {
  const job = researchAt(b.id);
  if (job?.key !== key) return finalStudy(key) ? [study(b, key, 0), study(b, key, 1)] : [study(b, key)];
  const d = TECH_DEF[key];
  const label = job.pick === undefined ? d.name : SPECIALTY[key][job.pick];
  return [
    {
      act: 'cancelResearch',
      icon: d.icon,
      name: '取消研发',
      key: '',
      tip: `${label} · 取消返还 ${costText(d.cost[G.tech[key]], true)}`,
      sweep: { left: job.end - G.time, total: TECH_TIME },
      run: () => report(command({ t: 'cancelResearch', id: b.id })),
    },
  ];
}

function smelt(b: Building, mat: keyof typeof LEGION.batch): CardCmd {
  const cmd = { t: 'smelt', id: b.id, mat } as const;
  const need = reasonText(legionCheck(cmd));
  const n = G.legion.points;
  const cost = LEGION.batch[mat];
  const have = G.mats[mat];
  return {
    act: 'smelt',
    name: `熔${MATS[mat]}`,
    icon: mat === 'scrap' ? 'stat:mats' : 'stat:stone',
    key: '',
    tip: need
      ? `军械库 · ${cost} ${MATS[mat]} 换 1 军团锻造值。现有 ${have} ${MATS[mat]}、${n} 点`
      : `军械库 · ${MATS[mat]} ${have} → ${have - cost}（消耗 ${cost}），军团锻造值 ${n} → ${n + 1}`,
    need,
    disabled: !!need,
    run: () => report(command(cmd)),
  };
}

function forge(b: Building, track: ForgeTrack): CardCmd {
  const cmd = { t: 'legion', id: b.id, track } as const;
  const need = reasonText(legionCheck(cmd));
  const lv = G.legion[track];
  const cost = LEGION.costs[lv];
  const label = track === 'dmg' ? '伤害' : '攻速';
  const stat = (level: number) => `+${pctOf(LEGION[track] * level)}`;
  const change = cost ? ` → ${stat(lv + 1)}，消耗 ${cost} 军团锻造值` : '（已满级）';
  return {
    act: 'legion',
    name: `${label} ${lv}/${LEGION.costs.length}`,
    icon: track === 'dmg' ? 'atk:normal' : 'stat:rate',
    key: '',
    tip: `军械库 · 士兵与防御塔${label} ${stat(lv)}${change}。现有 ${G.legion.points} 点`,
    need,
    disabled: !!need,
    run: () => report(command(cmd)),
  };
}

export const legionCard = (b: Building): CardCmd[] => [
  smelt(b, 'scrap'),
  smelt(b, 'dust'),
  forge(b, 'dmg'),
  forge(b, 'speed'),
];
