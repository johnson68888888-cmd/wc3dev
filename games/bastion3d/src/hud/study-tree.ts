// Shared command quotes for technology nodes, details and keyboard-free research.
import { legionCheck } from '../buildings/armoury.ts';
import { BLD, type Building } from '../buildings/buildings.ts';
import { techCheck, techCost } from '../buildings/research.ts';
import { researchAt } from '../buildings/research-state.ts';
import { upgradeCheck, upgradeTip } from '../buildings/upgrade.ts';
import { BDEF, type BuildingKey, type Cost } from '../data/buildings.ts';
import { type ForgeTrack, LEGION } from '../data/forge.ts';
import { type Branch, REFINE, SPECIALTY, TECH_DEF, TECH_MAX, TECH_TIME, type TechKey } from '../data/research.ts';
import { DOCTRINE_TIME, DOCTRINES, type Doctrine, PROJECTS, type Project, type ResearchKey } from '../data/studies.ts';
import { UPG } from '../data/upgrades.ts';
import { t } from '../i18n/t.ts';
import type { Cmd } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { reasonText } from '../sim/reason.ts';
import { refineEffect, studyEffect } from './armoury-card.ts';
import { pctOf } from './format.ts';
import type { IconName } from './icons/icon.tsx';

type Job = (typeof G.research)[number];
export interface NodeQuote {
  id: string;
  name: string;
  icon: IconName;
  effect: string;
  cost?: Cost;
  seconds?: number;
  cmd?: Cmd;
  job?: Job;
  done: boolean;
  lost?: boolean;
  need: string;
  source: BuildingKey;
}
export function lab(key: BuildingKey): Building | undefined {
  let first: Building | undefined;
  for (const b of BLD) {
    if (!b.alive || b.f !== HUMAN || !b.done || b.def.key !== key) continue;
    first ??= b;
    if (!b.queue.length && !researchAt(b.id)) return b;
  }
  return first;
}
function status(key: ResearchKey, lv: number, target: number, pick?: Branch, chosen?: Branch) {
  const job = G.research.find((j) => j.key === key);
  const lost = pick !== undefined && chosen !== undefined && pick !== chosen;
  return { done: lv >= target && !lost, lost, job: lv + 1 === target && pick === job?.pick ? job : undefined };
}
export function military(key: TechKey, lv: number, pick?: Branch): NodeQuote {
  const d = TECH_DEF[key];
  const b = lab(d.building);
  const cur = G.tech[key];
  const cmd = b && { t: 'research' as const, id: b.id, key, pick };
  const name = pick === undefined ? `${d.name} ${lv}` : SPECIALTY[key][pick];
  const effect = studyEffect(key, lv, pick) + (pick === undefined ? '' : t`。与「${SPECIALTY[key][1 - pick]}」互斥`);
  const need = !cmd
    ? t`需${BDEF[d.building].name}`
    : cur + 1 < lv
      ? t`需${d.name} ${lv - 1}`
      : reasonText(techCheck(cmd));
  return {
    id: key + lv + (pick ?? ''),
    name,
    effect,
    source: d.building,
    icon: pick === undefined ? d.icon : (`study:${key}${pick}` as IconName),
    cost: d.cost[lv - 1],
    seconds: TECH_TIME,
    cmd,
    need,
    ...status(key, cur, lv, pick, G.spec[key]),
  };
}
/** The one node that never closes: always the next refinement level. */
function refinement(key: TechKey): NodeQuote {
  const lv = Math.max(TECH_MAX, G.tech[key]) + 1;
  return {
    ...military(key, lv),
    id: `${key}+`,
    name: t`精研 ${lv - TECH_MAX}`,
    effect: refineEffect(key, lv - TECH_MAX),
    cost: techCost(key, lv - 1),
    seconds: REFINE.seconds,
  };
}
function doctrine(key: Doctrine): NodeQuote {
  const d = DOCTRINES[key];
  const b = lab(d.building);
  const cmd = b && { t: 'research' as const, id: b.id, key };
  const need = cmd ? reasonText(techCheck(cmd)) : t`需${BDEF[d.building].name}`;
  return {
    id: key,
    name: d.name,
    source: d.building,
    icon: `study:${key}` as IconName,
    effect: d.effect,
    cost: d,
    seconds: DOCTRINE_TIME,
    cmd,
    need,
    ...status(key, Number(!!G.doctrines[key]), 1),
  };
}
function projectName(key: Project, lv: number, label?: string): string {
  if (key === 'cc') return lv === 2 ? t`要塞` : t`堡垒`;
  if (key === 'catapult') return t`燃烧投石`;
  return label ?? `${BDEF[key].name} ${lv}`;
}
function project(key: Project, lv: number): NodeQuote {
  const b = lab(key);
  const cur = G.projects[key] ?? b?.lv ?? 1;
  const [gold, wood, seconds] = PROJECTS[key][lv - 2];
  const row = UPG[key]?.[lv - 2];
  if (!row) throw Error(key);
  const name = projectName(key, lv, row.name);

  const icon = key === 'cc' || key === 'house' || key === 'catapult' ? row.model : key;
  const need = !b
    ? t`需${BDEF[key].name}`
    : cur + 1 < lv
      ? t`需${key === 'cc' ? t`要塞` : `${BDEF[key].name} ${lv - 1}`}`
      : reasonText(upgradeCheck(b));
  const base = upgradeTip(key, lv, row).split(t`：`).at(-1);
  const extra =
    key === 'cc' ? t`，驻军 ${row.garrison}${lv === 2 ? t`，解锁迫击炮手` : ''}` : t`。现有和新建的同类建筑同步升级`;
  return {
    id: key + lv,
    name,
    icon: icon as IconName,
    effect: base + extra,
    source: key,
    cost: { gold, wood },
    seconds,
    need,
    cmd: b && { t: 'upgrade', id: b.id },
    ...status(key, cur, lv),
  };
}
function forge(track: ForgeTrack, lv: number): NodeQuote {
  const b = lab('barracks');
  const cur = G.legion[track];
  const cmd = b && { t: 'legion' as const, id: b.id, track };
  const name = track === 'dmg' ? t`伤害` : t`攻速`;
  return {
    id: track + lv,
    name: `${name} ${lv}`,
    source: 'barracks',
    icon: track === 'dmg' ? 'atk:normal' : 'stat:rate',
    done: lv <= cur,
    effect: t`士兵和防御塔${name} +${pctOf(LEGION[track] * lv)}，消耗 ${LEGION.costs[lv - 1]} 点锻造值`,
    need: !cmd ? t`需兵营` : lv > cur + 1 ? t`需${name} ${lv - 1}` : reasonText(legionCheck(cmd)),
    cmd,
  };
}
export function treeRows(city: boolean): NodeQuote[][] {
  const line = (k: TechKey) => [military(k, 1), military(k, 2), military(k, 3, 0), military(k, 3, 1), refinement(k)];
  const pair = (k: Project) => PROJECTS[k].map((_, i) => project(k, i + 2));
  const forgeRow = (k: ForgeTrack) => LEGION.costs.map((_, i) => forge(k, i + 1));
  if (!city)
    return [
      line('weapon'),
      line('armor'),
      [doctrine('shield'), doctrine('pierce'), doctrine('barb'), doctrine('alchemy'), doctrine('quiet')],
      forgeRow('dmg'),
      forgeRow('speed'),
    ];
  return [
    line('fort'),
    [doctrine('beacon'), doctrine('militia'), project('cc', 2), doctrine('merlon'), doctrine('oil'), project('cc', 3)],
    pair('house'),
    pair('ballista'),
    pair('saw'),
    pair('catapult'),
    pair('dock'),
    pair('tower'),
  ];
}
