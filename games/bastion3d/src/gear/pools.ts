// Match weapon bases and rolls to the hero, including gear made before the first summon.
import {
  AFFIX,
  type AffixKey,
  GEAR,
  GEAR_KEYS,
  type GearKey,
  type GearSlot,
  MELEE_POOL,
  SLOT_POOL,
} from '../data/affixes.ts';
import { IDEF, type ItemDef, type ItemKey, MELEE_CHARM, MELEE_WEAPON } from '../data/items.ts';
import { G } from '../sim/game-state.ts';
import type { Gear } from './gear.ts';

const ranged = GEAR_KEYS.filter((k) => GEAR[k].slot !== 'weapon' || k === 'bow' || k === 'crossbow');
const melee = ranged.filter((k) => k !== 'quiver');
export const dropBases = (): readonly GearKey[] => (G.hero.kind === 'watcher' ? ranged : melee);

export function heroBase(k: GearKey): GearKey {
  const kind = G.hero.kind;
  return kind !== 'watcher' && GEAR[k].slot === 'weapon' ? MELEE_WEAPON[kind] : k;
}

export function affixPool(slot: GearSlot): readonly AffixKey[] {
  if (G.hero.kind !== 'watcher' && (slot === 'weapon' || slot === 'helm')) return MELEE_POOL[slot];
  return SLOT_POOL[slot];
}

const charm: ItemDef = { ...IDEF.scope, ...MELEE_CHARM, range: undefined };
export const shopDef = (key: ItemKey): ItemDef => (key === 'scope' && G.hero.kind !== 'watcher' ? charm : IDEF[key]);

/** Keep named heirlooms and their effects. Convert reach at the same relative roll, without consuming RNG. */
function fit(g: Gear): void {
  if (!g.leg) g.base = heroBase(g.base);
  fitAffixes(g.aff);
  if (g.ate) fitAffixes(g.ate);
}

function fitAffixes(list: Gear['aff']): void {
  for (const a of list) {
    if (G.hero.kind === 'watcher' && a.k === 'splash') {
      a.k = 'range';
      a.v = (a.v * AFFIX.range.base) / AFFIX.splash.base;
    } else if (G.hero.kind !== 'watcher' && a.k === 'range') {
      a.k = 'recovery';
      a.v = (a.v * AFFIX.recovery.base) / AFFIX.range.base;
    }
  }
}

export function fitEarlyGear(): void {
  for (const g of G.hero.items) if (g && typeof g === 'object') fit(g);
  for (const d of G.loot.drops) fit(d.gear);
}
