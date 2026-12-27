// HUD change signature: a hash of what the polled HUD parts read from game objects, computed without allocating, so
// the refresh timer re-renders only when it changed. Signals and refresh() after UI actions bypass it.

import { heroPilot, playerDeputy } from '../ai/control-state.ts';
import { worksAt } from '../ai/horde-orders.ts';
import { poolJob } from '../ai/horde-research.ts';
import { horde } from '../ai/horde-state.ts';
import { Snd } from '../audio/sound.ts';
import { BOSS } from '../boss/boss-state.ts';
import { BLD, type Building } from '../buildings/buildings.ts';
import { place } from '../buildings/place.ts';
import { repairSlowed } from '../buildings/repair.ts';
import { inspectable } from '../buildings/scout.ts';
import { RETURN_TIMES } from '../data/ai.ts';
import { MAT_KEYS } from '../data/forge.ts';
import { waveIntervalSeconds, waveLimit } from '../data/rules.ts';
import { HERO_STATUS, Z_STATUS } from '../data/status.ts';
import type { UnitBoosts } from '../data/unit-boost.ts';
import { bBurning } from '../fire/building-fire.ts';
import { heroUnit } from '../heroes/hero.ts';
import { auraRate } from '../heroes/hero-skills.ts';
import { inMendAura } from '../heroes/iron-skills.ts';
import { inDeathAura } from '../heroes/lich-skills.ts';
import { activeKey, groups, sel, selZombieRow } from '../input/selection.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { depots } from '../sim/storage.ts';
import { armyAuraRate } from '../units/army-aura.ts';
import { campHps } from '../units/camp-heal.ts';
import { inheritedDmg, triggerClock, troopShield } from '../units/troop-state.ts';
import { restHps } from '../units/unit-orders.ts';
import { guarded, popUsed, type Soldier } from '../units/units.ts';
import { soldierSpeedMul } from '../world/slope-speed.ts';
import { zStatusLeft } from '../zombies/status.ts';
import { Z, ZS } from '../zombies/zombies.ts';
import { calamitySign } from './calamity-watch.ts';
import { resFlash } from './deny.ts';
import { SESSION } from './state.ts';

let h = 0;
/** Folds an integer into the hash. */
function mix(n: number): void {
  h = Math.imul(h ^ (n | 0), 16777619);
}
/** seconds as tenths, rounded up: what a countdown or sweep shows */
const tenths = (s: number): number => (s > 0 ? Math.ceil(s * 10) : 0);

function mixText(s: string): void {
  for (let i = 0; i < s.length; i++) mix(s.charCodeAt(i));
}

let lead: string | null = null;
function mixGridCell(s: Soldier): void {
  mix(s.id);
  mix(+s.ai);
  mix(+s.alive);
  mix(Math.round((s.hp / s.def.hp) * 50));
  mix(s.kills);
  if (!s.alive || s.def.key !== lead) return;
  lead = null;
  mixSoldier(s);
}

function mixSoldier(s: Soldier): void {
  mix(s.id);
  mix(+s.ai);
  mix(Math.ceil(s.hp));
  mix(s.kills);
  if (s.battle) {
    mix(s.battle.stacks);
    mix(Math.ceil(troopShield(s)));
    mix(tenths(s.battle.shieldEnd - G.time));
    mix(tenths(s.battle.immuneEnd - G.time));
    mix(tenths(s.battle.bonusEnd - G.time));
    mix(Math.round(inheritedDmg(s.battle) * 10000));
  }
  const rules = s.def.boost?.rules;
  if (rules)
    for (let i = 0; i < rules.length; i++) {
      const c = triggerClock(s, rules[i]);
      if (!c) continue;
      mix(c.id);
      mix(c.count);
      mix(c.fired);
      mix(tenths(c.ready - G.time));
    }
  mix(Math.round(s.def.spd * soldierSpeedMul(s) * 100));
  mix(s.cd > 0 ? 1 : 0);
  mixText(s.order.kind);
  mix(auraRate(s) < 1 ? 1 : 0);
  mix(Math.round(armyAuraRate(s) * 10000));
  mix(guarded(s) ? 1 : 0);
  // healing sources the panel's regen shows
  mix((inDeathAura(s) ? 1 : 0) | (inMendAura(s.x, s.z) ? 2 : 0) | (restHps(s) > 0 ? 8 : 0));
  mix(Math.round(campHps(s) * 100));
}

function mixBuilding(b: Building): void {
  mix(b.id);
  mix(+b.ai);
  mix(Math.ceil(b.hp));
  mix(Math.ceil(b.mhp));
  mix(b.lv);
  mix(b.done ? 1 : 0);
  mix(Math.floor(b.prog * 100));
  mix((b.rep > 0 ? 1 : 0) | (bBurning(b) ? 2 : 0) | (inMendAura(b.x, b.z) ? 4 : 0) | (repairSlowed(b) ? 8 : 0));
  const work = worksAt(b.id);
  if (work) {
    mix(work.serial);
    mix(tenths(work.end - G.time));
  }
  if (b.def.key === 'pool' && inspectable(b)) {
    const job = poolJob(b.id);
    if (job) {
      mixText(job.key);
      mix(tenths(job.end - G.time));
    }
  }
  mix(b.trees.length);
  mix(b.garN);
  for (let i = 0; i < b.garN; i++) {
    mix(b.garU[i] as number);
    mix(Math.ceil(b.garHp[i] as number));
  }
  mix(b.queue.length);
  if (b.queue.length) mix(Math.floor(b.qt));
  for (let i = 0; i < b.queue.length; i++) mixText(b.queue[i]);
}

function mixHero(): void {
  mix(+heroPilot().on);
  mix(+heroPilot().choose);
  const o = G.hero;
  const hu = heroUnit();
  mix(o.summoned ? 1 : 0);
  mix(hu ? Math.ceil(hu.hp) : -1);
  mix(hu?.ai ? 1 : 0);
  mix(o.level);
  mix(o.xp);
  mix(o.slot);
  mix(o.guard ? 1 : 0);
  for (const k in o.skills) {
    mix(o.skills[k as keyof typeof o.skills]);
    mix(tenths(o.cd[k as keyof typeof o.cd]));
  }
  for (const k in o.itemCd) mix(tenths(o.itemCd[k as keyof typeof o.itemCd]));
  for (let i = 0; i < o.items.length; i++) {
    mix(o.items[i] ? 1 : 0);
    mix(o.counts[i]);
  }
  for (const k of HERO_STATUS) mix(tenths(o.st[k]));
  for (const k of o.talents) mix(k);
  for (const level of o.upgrades[o.kind]) mix(level);
  for (const k of MAT_KEYS) mix(G.mats[k]);
  mix(tenths(G.buffs.haste));
  mix(tenths(G.buffs.dmg2x));
  mixProgress();
  mix(G.tech.weapon);
  mix(G.tech.armor);
  mix(G.tech.fort);
  mix(G.streak);
  mix(Math.ceil(G.streakT * 4));
  mix(BOSS.phase);
}

// The simulation replaces the whole table, including on load. This also catches changes limited to rules.
let seenBoosts: UnitBoosts | undefined;
let revision = 0;
function mixProgress(): void {
  if (seenBoosts !== G.unitBoosts) {
    seenBoosts = G.unitBoosts;
    revision++;
  }
  mix(revision);
  mix(G.legion.points);
  mix(G.legion.dmg);
  mix(G.legion.speed);
  mix(G.spec.weapon ?? -1);
  mix(G.spec.armor ?? -1);
  mix(G.spec.fort ?? -1);
  for (const j of G.research) {
    mix(j.id);
    mixText(j.key);
    mix(j.pick ?? -1);
    mix(tenths(j.end - G.time));
  }
}

function mixDeputy(): void {
  const d = playerDeputy();
  mix(+d.on);
  mix(d.keep);
  mix(d.level);
  mix(d.reserve);
  mixText(d.style);
  mix(+d.reviewing);
  if (d.plans.length) {
    mix(+(G.dawnAt > 0 || G.finalSpawned));
    mix(d.army?.city.gold ?? 0);
    mix(d.army?.city.wood ?? 0);
  }
  mix(d.plans.length);
  mix(RETURN_TIMES.indexOf(d.delay));
}

function mixSel(): void {
  mixDeputy();
  mix(sel.units.size);
  mix(sel.bs.size);
  if (sel.units.size > 1) {
    lead = activeKey();
    if (lead) mixText(lead);
    sel.units.forEach(mixGridCell);
  } else sel.units.forEach(mixSoldier);
  sel.bs.forEach(mixBuilding);
  const z = sel.z;
  if (!z) return;
  const i = selZombieRow(z);
  mix(i);
  if (i < 0) return;
  mix(z.id);
  mix(horde()?.mutations.length ?? 0);
  mix(Math.ceil(Z.hp[i]));
  mix(Z.state[i]);
  for (const k of Z_STATUS) mix(tenths(zStatusLeft(i, k)));
}

function mixWorldCounts(): void {
  let dmgN = 0;
  let garN = 0;
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!b.alive) continue;
    if (b.done && b.hp < b.mhp && b.rep <= 0) dmgN++;
    garN += b.garN;
  }
  mix(dmgN);
  mix(garN);
}

/** The hash of everything the timer-refreshed HUD shows; equal hashes mean nothing visible changed. */
export function hudSignature(): number {
  h = 2166136261;
  mix(Math.floor(wallet(HUMAN).gold));
  mix(Math.floor(wallet(HUMAN).wood));
  mix(depots(HUMAN));
  mix(G.income[HUMAN].gold);
  mix(G.income[HUMAN].wood);
  mix(resFlash.gold);
  mix(resFlash.wood);
  mix(popUsed(HUMAN));
  mix(G.popCap[HUMAN]);
  mix(ZS.live);
  mix(G.kills);
  mix(G.wave);
  mix(G.loot.drops.length);
  const left = G.nextWave - G.time;
  mix(Math.ceil(left));
  if (G.wave < waveLimit(G.rules)) mix(Math.floor((left / waveIntervalSeconds(G.rules, G.wave)) * 100));
  mix(G.waveLeft || 0);
  mix((G.bossDead ? 1 : 0) | (G.night ? 2 : 0) | (G.over ? 4 : 0) | (Snd.on ? 8 : 0) | (G.founded ? 16 : 0));
  calamitySign(mix);
  mix(SESSION.speed);
  mix(innerWidth * 4096 + innerHeight);
  if (place.key) mixText(place.key);
  mixWorldCounts();
  mixHero();
  mixSel();
  for (let i = 0; i < groups.length; i++) {
    mix(groups[i].units.size);
    mix(groups[i].bs.size);
  }
  return h;
}
