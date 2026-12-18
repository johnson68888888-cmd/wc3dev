// WC3 army and fortification research (data/research.ts): weapon, armor and fort upgrades (levels 1-3).

import type { Cost } from '../data/buildings.ts';
import { type Branch, TECH_DEF, TECH_KEYS, TECH_MAX, TECH_TIME, type TechKey } from '../data/research.ts';
import { UPG } from '../data/upgrades.ts';
import { IN, runGain } from '../meta/run-stats.ts';
import { bldHpMul } from '../meta/tech-bonuses.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import type { BuildingId } from '../sim/ids.ts';
import { why } from '../sim/reason.ts';
import { canPay, pay } from '../sim/wallet.ts';
import { rankSync } from '../units/soldier-rank.ts';
import { SOL } from '../units/units.ts';
import { wallHpChanged } from '../world/grid.ts';
import type { StudyCmd } from './armoury.ts';
import { BLD, type Building } from './buildings.ts';
import { finalStudy, researchAt, researching } from './research-state.ts';
import { territoryUpdate } from './territory.ts';
import { setLevel } from './upgrade.ts';

/** Next level cost of tech `key`, or null when maxed. */
export function techCost(key: TechKey): Cost | null {
  const lv = G.tech[key];
  return lv < TECH_MAX ? TECH_DEF[key].cost[lv] : null;
}

/** A single job per building and per technology. Only the final level accepts a choice. */
const invalidPick = (key: TechKey, pick?: Branch): boolean =>
  finalStudy(key) ? pick !== 0 && pick !== 1 : pick !== undefined;
export function techCheck({ id, key, pick }: StudyCmd): string {
  if (!TECH_KEYS.includes(key)) return why('noTech');
  const d = TECH_DEF[key];
  const b = BLD[id];
  if (!Number.isInteger(id) || !b?.alive || !b.done || b.f !== HUMAN || b.def.key !== d.building)
    return why('needBld', d.building === 'barracks' ? '兵营' : '指挥中心');
  const c = techCost(key);
  if (!c) return why('techMax');
  if (b.queue.length) return why('training');
  if (researchAt(id) || researching(key)) return why(b.def.key === 'cc' ? 'mainBusy' : 'techBusy');
  if (invalidPick(key, pick)) return why('noChoice');
  return canPay(HUMAN, c) ? '' : why('noRes');
}

export function techApply({ id, key, pick }: StudyCmd): void {
  pay(HUMAN, TECH_DEF[key].cost[G.tech[key]]);
  G.research.push({ id, key, pick, end: G.time + TECH_TIME });
}

export function cancelStudy(id: BuildingId): void {
  const index = G.research.findIndex((j) => j.id === id);
  const key = G.research[index].key;
  const c = key === 'cc' ? UPG.cc?.[BLD[id].lv - 1] : TECH_DEF[key].cost[G.tech[key]];
  if (!c) return;
  pay(HUMAN, c, -1);
  runGain(IN.refund, c.gold, c.wood);
  G.research.splice(index, 1);
}

/** A ruined building loses its job. Player cancellation alone refunds the price. */
export function researchStep(dt: number): void {
  const jobs = G.research;
  if (!jobs.length) return;
  let n = 0;
  for (let i = 0; i < jobs.length; i++) {
    const j = jobs[i];
    const b = BLD[j.id];
    if (!b?.alive) continue;
    if (j.end - G.time > dt / 2) {
      jobs[n++] = j;
      continue;
    }
    if (j.key === 'cc') {
      setLevel(b, b.lv + 1);
      G.dirtyEco = true;
      territoryUpdate(BLD);
      EV.emit(E.upgraded, b.x, 0, b.z, 0, b.id);
      continue;
    }
    if (j.pick !== undefined) G.spec[j.key] = j.pick;
    G.tech[j.key]++;
    if (j.key === 'armor') syncSoldiersArmor();
    else if (j.key === 'fort') syncBuildingsFort();
    EV.emit(E.techUp, b.x, 0, b.z, G.tech[j.key], TECH_KEYS.indexOf(j.key));
  }
  jobs.length = n;
}

function syncSoldiersArmor(): void {
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k];
    if (!s.alive || s.def.hero) continue;
    const oldMax = s.def.hp;
    rankSync(s);
    if (s.def.hp > oldMax) s.hp += s.def.hp - oldMax;
  }
}

function syncBuildingsFort(): void {
  for (let k = 0; k < BLD.length; k++) {
    const b = BLD[k];
    if (!b.alive || !isAlly(HUMAN, b.f)) continue;
    raiseMaxHp(b, Math.round(b.st.hp * bldHpMul()));
  }
}

/** Raises b's max hp to `target` (never lowers it), keeping its hp share and at least the hp it has now. */
function raiseMaxHp(b: Building, target: number): void {
  if (target <= b.mhp) return;
  const ratio = b.hp / b.mhp;
  b.mhp = target;
  b.hp = Math.min(target, Math.max(b.hp, ratio * target));
  if (b.def.wall) wallHpChanged(b.id);
}
