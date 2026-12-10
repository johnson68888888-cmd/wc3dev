// Wave boon system: dawn 3-choice offers, picking and stacking boons, fortress regen, deferred corpse explosions.
import { BLD } from './buildings.ts';
import { BOON_CHOICES, BOON_KEYS, BOON_VAL, BOONS, type BoonKey } from './data/boons.ts';
import { SPELL_ATK } from './data/damage.ts';
import { E, EV } from './events.ts';
import { G } from './game-state.ts';
import { wallHpChanged } from './grid.ts';
import { heroRefresh } from './hero.ts';
import { why } from './reason.ts';
import { IN, runGain } from './run-stats.ts';
import { SR } from './sim-rng.ts';
import { BOON_POPS, bldHpMul, boonCount } from './tech-bonuses.ts';
import { uSpawn } from './units.ts';
import { zDamageArea } from './zombie-damage.ts';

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
    G.gold += BOON_VAL.xpRush.gold;
    G.wood += BOON_VAL.xpRush.wood;
    runGain(IN.camp, BOON_VAL.xpRush.gold, BOON_VAL.xpRush.wood);
  } else if (k === 'heroPower' || k === 'critFeast') heroRefresh();
  EV.emit(E.boonPick, G.hero.x, 0, G.hero.z, G.boons[k] ?? 1, BOON_KEYS.indexOf(k));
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
    if (!b.alive || !(b.def.wall || b.st.range)) continue;
    const target = Math.round(b.st.hp * bldHpMul(true));
    if (target <= b.mhp) continue;
    const ratio = b.hp / b.mhp;
    b.mhp = target;
    b.hp = Math.min(target, Math.max(b.hp, ratio * target));
    if (b.def.wall) wallHpChanged(b.id);
  }
}

/** Per step: flushes queued corpsePop blasts and regenerates walls/towers under fortress boon. */
export function boonStep(dt: number): void {
  if (BOON_POPS.length > 0) {
    const C = BOON_VAL.corpsePop;
    const dmg = C.dmg * boonCount('corpsePop');
    for (let k = 0; k < BOON_POPS.length; k += 2) {
      const x = BOON_POPS[k];
      const z = BOON_POPS[k + 1];
      zDamageArea(x, z, C.r, dmg, SPELL_ATK);
      EV.emit(E.corpseBurst, x, 0, z, C.r);
    }
    BOON_POPS.length = 0;
  }
  const f = boonCount('fortress');
  if (!f) return;
  const heal = BOON_VAL.fortress.regen * f * dt;
  for (let k = 0; k < BLD.length; k++) {
    const b = BLD[k];
    if (!b.alive || !b.done || b.hp >= b.mhp || !(b.def.wall || b.st.range)) continue;
    b.hp = Math.min(b.mhp, b.hp + heal);
    if (b.def.wall) wallHpChanged(b.id);
  }
}
