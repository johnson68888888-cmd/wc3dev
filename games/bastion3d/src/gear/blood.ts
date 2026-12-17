// Consume exactly once. Cleansing keeps the extra stat and the visible forge history.
import type { Rng } from '@wc3dev/core';
import { GEAR } from '../data/affixes.ts';
import { BLOOD } from '../data/forge.ts';
import { Q, QUALITY } from '../data/quality.ts';
import { heroRefresh } from '../heroes/hero.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { SR } from '../sim/sim-rng.ts';
import { affixValue, pickAffix } from './affix-roll.ts';
import { forgeCheck, gearAt } from './forge.ts';
import type { Gear } from './gear.ts';
import { affixPool } from './pools.ts';

const extra = (g: Gear) => affixPool(GEAR[g.base].slot).filter((k) => !g.aff.some((a) => a.k === k));
export function bloodCheck(slot: number, wash = false): string {
  const g = gearAt(slot);
  const block = forgeCheck(slot);
  if (!g || block) return block;
  if (wash) {
    if (g.blood !== 'wound' && g.blood !== 'wither') return why('noChoice');
    return G.mats.dust < BLOOD.wash ? why('noMats') : '';
  }
  if (g.blood || g.ink || !g.aff.length || g.q < Q.purple || !extra(g).length) return why('noChoice');
  return G.mats.essence < BLOOD.cost ? why('noMats') : '';
}
export function bloodRoll(g: Gear, r: Rng): void {
  const f = r();
  if (f < BLOOD.quench) {
    const choices = g.aff.filter((a) => a.t !== 1);
    const list = choices.length ? choices : g.aff;
    const a = list[Math.floor(r() * list.length)];
    a.t = 1;
    a.v = Math.max(a.v, affixValue(a.k, g.lv, 1, r()));
    g.blood = 'temper';
    return;
  }
  const k = pickAffix(extra(g), r);
  const t = QUALITY[g.q].tier;
  g.aff.push({ k, t, v: affixValue(k, g.lv, t, r()) });
  g.blood = f < BLOOD.quench + BLOOD.grow ? 'grow' : r() < 0.5 ? 'wound' : 'wither';
}
export function bloodApply(slot: number, wash = false): void {
  const g = gearAt(slot);
  if (!g) return;
  if (wash) {
    G.mats.dust -= BLOOD.wash;
    g.blood = 'washed';
  } else {
    G.mats.essence -= BLOOD.cost;
    bloodRoll(g, SR.loot);
  }
  heroRefresh();
  const bad = g.blood === 'wound' || g.blood === 'wither';
  EV.emit(E.blood, G.hero.x, 0, G.hero.z, slot, bad ? 1 : 0);
}
