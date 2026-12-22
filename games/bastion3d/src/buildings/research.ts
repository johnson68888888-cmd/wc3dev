// WC3 army and fortification research (data/research.ts): weapon, armor and fort upgrades (levels 1-3, then
// refinement without an end).

import { hordeRefined } from '../ai/horde-economy.ts';
import type { Cost } from '../data/buildings.ts';
import {
  type Branch,
  REFINE,
  refinePrice,
  TECH_DEF,
  TECH_KEYS,
  TECH_MAX,
  TECH_TIME,
  type TechKey,
} from '../data/research.ts';
import { DOCTRINE_TIME, DOCTRINES, isDoctrine, isProject, PROJECTS, type Project } from '../data/studies.ts';
import { t } from '../i18n/t.ts';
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
import { finishUpgrade, setLevel } from './upgrade.ts';

/** Cost of level `lv` + 1 of tech `key`: its table row, then the last row × the refinement price. */
export function techCost(key: TechKey, lv: number = G.tech[key]): Cost {
  if (lv < TECH_MAX) return TECH_DEF[key].cost[lv];
  const c = TECH_DEF[key].cost[TECH_MAX - 1];
  const k = refinePrice(lv + 1 - TECH_MAX);
  return { gold: Math.round(c.gold * k), wood: Math.round(c.wood * k) };
}

/** A single job per building and per technology. Only the final level accepts a choice. */
const invalidPick = (key: TechKey, pick?: Branch): boolean =>
  finalStudy(key) ? pick !== 0 && pick !== 1 : pick !== undefined;
function ready(b: Building, building: string): boolean {
  return !!b?.alive && b.done && b.f === HUMAN && b.def.key === building;
}
export function techCheck({ id, key, pick }: StudyCmd): string {
  const one = isDoctrine(key);
  if (!one && !TECH_KEYS.includes(key)) return why('noTech');
  const d = one ? DOCTRINES[key] : TECH_DEF[key];
  const b = BLD[id];
  if (!Number.isInteger(id) || !ready(b, d.building))
    return why('needBld', d.building === 'barracks' ? t`兵营` : t`指挥中心`);
  if (one && DOCTRINES[key].keep && b.lv < 2) return why('needBld', t`要塞`);
  const c = studyCost(key, b.lv);
  if (!c) return why('techMax');
  return queueCheck(b, { id, key, pick, t: 'research' }, c);
}
function queueCheck(b: Building, { id, key, pick }: StudyCmd, c: Cost): string {
  const one = isDoctrine(key);
  if (b.queue.length) return why('training');
  if (researchAt(id) || researching(key)) return why(b.def.key === 'cc' ? 'mainBusy' : 'techBusy');
  if (one ? pick !== undefined : invalidPick(key, pick)) return why('noChoice');
  return canPay(HUMAN, c) ? '' : why('noRes');
}

export function techApply({ id, key, pick }: StudyCmd): void {
  if (isDoctrine(key)) {
    pay(HUMAN, DOCTRINES[key]);
    G.research.push({ id, key, seconds: DOCTRINE_TIME, end: G.time + DOCTRINE_TIME });
    return;
  }
  pay(HUMAN, techCost(key));
  const seconds = G.tech[key] < TECH_MAX ? TECH_TIME : REFINE.seconds;
  G.research.push({ id, key, pick, seconds, end: G.time + seconds });
}

export function cancelStudy(id: BuildingId, requested?: Job['key']): void {
  const job = researchAt(id, requested);
  if (!job) return;
  const index = G.research.indexOf(job);
  const key = G.research[index].key;
  const c = studyCost(key, BLD[id].lv);
  if (!c) return;
  pay(HUMAN, c, -1);
  runGain(IN.refund, c.gold, c.wood);
  G.research.splice(index, 1);
}

function studyCost(key: (typeof G.research)[number]['key'], lv: number): Cost | undefined {
  if (isDoctrine(key)) return G.doctrines[key] ? undefined : DOCTRINES[key];
  if (!isProject(key)) return techCost(key);
  const [gold, wood] = PROJECTS[key][lv - 1];
  return { gold, wood };
}
function complete(key: Project, level: number): void {
  G.projects[key] = level;
  for (const b of BLD) if (b.alive && b.f === HUMAN && b.def.key === key && b.lv < level) finishUpgrade(b, level);
  if (key === 'cc') territoryUpdate(BLD);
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
    finishJob(j, b);
  }
  jobs.length = n;
}

type Job = (typeof G.research)[number];
function finishJob(j: Job, b: Building): void {
  if (isProject(j.key)) {
    complete(j.key, b.lv + 1);
    return;
  }
  if (isDoctrine(j.key)) {
    G.doctrines[j.key] = true;
    if (j.key === 'merlon') expandTowers();
    EV.emit(E.upgraded, b.x, 0, b.z, 0, b.id);
    return;
  }
  if (j.pick !== undefined) G.spec[j.key] = j.pick;
  G.tech[j.key]++;
  if (j.key === 'armor') syncSoldiersArmor();
  else if (j.key === 'fort') syncBuildingsFort();
  EV.emit(E.techUp, b.x, 0, b.z, G.tech[j.key], TECH_KEYS.indexOf(j.key));
}
function expandTowers(): void {
  for (const t of BLD)
    if (t.alive && t.f === HUMAN && (t.def.key === 'tower' || t.def.key === 'lookout')) setLevel(t, t.lv);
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

/** Standing buildings of either side catch up with their side's fort work. */
export function syncBuildingsFort(): void {
  for (let k = 0; k < BLD.length; k++) {
    const b = BLD[k];
    if (b.alive) raiseMaxHp(b, Math.round(b.st.hp * (isAlly(HUMAN, b.f) ? bldHpMul() : hordeRefined(b.f, 'fort'))));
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
