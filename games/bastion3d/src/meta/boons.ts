// Wave boon system: dawn 3-choice offers, picking and stacking boons, fortress regen, deferred corpse explosions.
import { ISSUE } from '../ai/touch.ts';
import { BLD } from '../buildings/buildings.ts';
import { raiseMaxHp } from '../buildings/research.ts';
import { BOON_CHOICES, BOON_KEYS, BOON_VAL, BOONS, type BoonKey } from '../data/boons.ts';
import { SPELL_ATK } from '../data/damage.ts';
import { heroRefresh } from '../heroes/hero.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { SR } from '../sim/sim-rng.ts';
import { uSpawn } from '../units/units.ts';
import { wallHpChanged } from '../world/grid.ts';
import { zDamageArea } from '../zombies/zombie-damage.ts';
import { IN, runGain, SRC, setSrc } from './run-stats.ts';
import { BOON_POPS, bldHpMul, boonCount, corpsePopDmg } from './tech-bonuses.ts';

/** Offers 3 distinct non-maxed boons at dawn (seeded `boons` stream). */
export function offerBoons(): void {
  if (G.over || G.boonOffer.length > 0) return;
  const pool: BoonKey[] = [];
  for (let i = 0; i < BOON_KEYS.length; i++) {
    const k = BOON_KEYS[i];
    if (boonCount(k) < BOONS[k].max) pool.push(k);
  }
  if (!pool.length) return;
  const offer: BoonKey[] = [];
  const want = Math.min(BOON_CHOICES, pool.length);
  for (let i = 0; i < want; i++) {
    const idx = Math.floor(SR.boons() * pool.length);
    offer.push(pool.splice(idx, 1)[0]);
  }
  G.boonOffer = offer;
  EV.emit(E.boonOffer, 0, 0, 0, offer.length);
}

/** Why boon choice `index` can't be picked now, or ''. */
export function boonCheck(index: number): string {
  if (!G.boonOffer.length) return why('noBoon');
  return Number.isInteger(index) && index >= 0 && index < G.boonOffer.length ? '' : why('badBoon');
}

/** Applies boon choice `index`, clears the offer, and triggers immediate rewards. */
export function boonApply(index: number): void {
  const k = G.boonOffer[index];
  if (!k) return;
  G.boons[k] = boonCount(k) + 1;
  G.boonOffer = [];
  if (k === 'reinforce') spawnReinforcements();
  else if (k === 'fortress') refreshFortHp();
  else if (k === 'xpRush') {
    wallet(HUMAN).gold += BOON_VAL.xpRush.gold;
    wallet(HUMAN).wood += BOON_VAL.xpRush.wood;
    runGain(IN.boon, BOON_VAL.xpRush.gold, BOON_VAL.xpRush.wood);
  } else if (k === 'heroPower' || k === 'critFeast') heroRefresh();
  EV.emit(E.boonPick, G.hero.x, +ISSUE.ai, G.hero.z, G.boons[k] ?? 1, BOON_KEYS.indexOf(k));
}

function spawnReinforcements(): void {
  const cc = BLD.find((b) => b.alive && b.def.key === 'cc');
  const cx = cc ? cc.x : 0;
  const cz = cc ? cc.z + cc.def.w / 2 + 1.5 : 4;
  for (let i = 0; i < BOON_VAL.reinforce.rangers; i++) uSpawn('ranger', cx + (i - 1) * 1.4, cz);
  for (let i = 0; i < BOON_VAL.reinforce.guards; i++) uSpawn('guardsman', cx + (i - 0.5) * 1.6, cz + 1.4);
}

function refreshFortHp(): void {
  for (let k = 0; k < BLD.length; k++) {
    const b = BLD[k];
    if (!b.alive || !isAlly(HUMAN, b.f) || !(b.def.wall || b.st.range)) continue;
    raiseMaxHp(b, Math.round(b.st.hp * bldHpMul(true)));
  }
}

/** Hp per s the fortress decree's stacks give finished walls and towers. */
export const fortressHps = (): number => BOON_VAL.fortress.regen * boonCount('fortress');

/** Per step: flushes queued corpsePop blasts and regenerates walls/towers under fortress boon. */
export function boonStep(dt: number): void {
  if (BOON_POPS.length > 0) {
    setSrc(SRC.other);
    const C = BOON_VAL.corpsePop;
    const dmg = corpsePopDmg();
    for (let k = 0; k < BOON_POPS.length; k += 2) {
      const x = BOON_POPS[k];
      const z = BOON_POPS[k + 1];
      zDamageArea(x, z, C.r, dmg, SPELL_ATK);
      EV.emit(E.corpseBurst, x, 0, z, C.r);
    }
    BOON_POPS.length = 0;
  }
  const hps = fortressHps();
  if (!hps) return;
  const heal = hps * dt;
  for (let k = 0; k < BLD.length; k++) {
    const b = BLD[k];
    if (!b.alive || !b.done || !isAlly(HUMAN, b.f) || b.hp >= b.mhp || !(b.def.wall || b.st.range)) continue;
    b.hp = Math.min(b.mhp, b.hp + heal);
    if (b.def.wall) wallHpChanged(b.id);
  }
}
