// Research, cancellation and legion smelting on the existing barracks and command centre cards.

import { legionCheck } from '../buildings/armoury.ts';
import type { Building } from '../buildings/buildings.ts';
import { techCheck, techCost } from '../buildings/research.ts';
import { finalStudy, researchAt } from '../buildings/research-state.ts';
import { upgradeCheck, upgradeInfo } from '../buildings/upgrade.ts';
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
import { hotkey } from './hotkeys.ts';

export function studyEffect(key: TechKey, level: number, pick?: Branch): string {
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
  const tip = `${d.name} ${level} 级 · ${studyEffect(key, level, branch)}`;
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
      data: { 'data-tech': key },
      icon: d.icon,
      name: '取消研发',
      key: '',
      tip: `${label} · 取消返还 ${costText(d.cost[G.tech[key]], true)}`,
      sweep: { left: job.end - G.time, total: TECH_TIME },
      run: () => report(command({ t: 'cancelResearch', id: b.id })),
    },
  ];
}

const fortIcon = (lv: number) => (lv === 1 ? 'cc' : lv === 2 ? 'cc2' : 'cc3');
export function keepStudy(b: Building): CardCmd {
  const j = researchAt(b.id);
  const info = upgradeInfo(b);
  const busy = j?.key === 'cc';
  const poor = !!info && !busy && reasonKey(upgradeCheck(b)) === 'noRes';
  const need = busy ? '' : !info ? '已满级' : reasonText(info.need);
  const key = fortIcon(b.lv);
  return {
    act: busy ? 'cancelResearch' : 'upgrade',
    data: { 'data-tech': 'cc' },
    icon: key,
    name: `主城 ${b.lv} / 3`,
    key: busy ? '' : hotkey('upgrade'),
    tip: busy ? '取消返还全部资源' : info ? `${info.tip}，研发 ${TECH_TIME} 秒` : '堡垒',
    disabled: !!need || poor,
    need,
    poor,
    cost: busy ? undefined : (info ?? undefined),
    sweep: busy ? { left: j.end - G.time, total: TECH_TIME } : undefined,
    run: () => report(command({ t: busy ? 'cancelResearch' : 'upgrade', id: b.id })),
  };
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
    icon: 'mat:scrap',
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

  forge(b, 'dmg'),
  forge(b, 'speed'),
];
