// One hidden class per def kind: base, ranked and hero defs are copied through these so every field exists in one
// order (absent options undefined). Hot per-soldier / per-building code reading `s.def` / `b.def` then stays
// monomorphic; mixed shapes made V8 deopt it (cloud audit round 7: army step alloc 11.6 → 8.2 KB).
import type { SpireId } from './arcane-lab.ts';
import type { BuildingKey } from './buildings.ts';
import type { ArmorType, AtkType } from './damage.ts';
import type { TowerId } from './sky-war.ts';
import type { UnitDef, UnitKey } from './units.ts';

/** A price: gold and wood (the defenders'), essence (the horde's, absent: 0). */
export type Cost = { gold: number; wood: number; essence?: number; bone?: number; soul?: number };
export interface WeaponStats {
  range?: number;
  minRange?: number;
  dmg?: number;
  rate?: number;
  splash?: number;
  multi?: number;
  atkType?: AtkType;
}

type PlantId = 'P01' | 'P02' | 'P03' | 'P04' | 'P05' | 'P06';
/** A machine of the sky forge (data/sky-grid.ts): its model, the current it makes (above 0) or draws, what must be held
 *  to raise it and how many may stand. */
export interface MechDef {
  readonly id: PlantId | TowerId;
  readonly power: number;
  readonly tier: 'basic' | 'high' | 'dragon';
  readonly cap?: number;
}
/** A tower of the arcane court (data/arcane-spires.ts): its spell, whether the master must have fallen first, and how
 *  many may stand. */
export interface SpireRight {
  readonly id: SpireId;
  readonly master?: boolean;
  readonly cap?: number;
}
export interface BuildingDef extends Cost, WeaponStats {
  key: BuildingKey;
  requires?: readonly string[];
  name: string;
  sight: number;
  w: number;
  depth?: number;
  hp: number;
  bt: number;
  pop?: number;
  ig?: number;
  iw?: number;
  terr: number;
  h: number;
  wall?: boolean;
  trains?: readonly UnitKey[];
  shop?: boolean;
  flammable?: number;
  light?: boolean;
  garrison?: number;
  water?: boolean;
  note?: string;
  /** essence income per economy tick (the horde's resource) */
  ie?: number;
  /** may stand off its faction's ground: it starts a claim of its own (the command center, a nest) */
  seed?: boolean;
  /** no building of an enemy faction within this many m of it (a nest keeps its distance) */
  foeGap?: number;
  /** a site starts at this fraction of full hp (default BLD_RULES.siteHp) */
  siteHp?: number;
  /** armor type and armor value (default BUILDING_ARMOR, 0) */
  armorType?: ArmorType;
  armor?: number;
  /** while burning it also loses this fraction of its max hp per s (flesh) */
  burnPct?: number;
  /** when hit it wakes and calls back its faction's sleeping guards within this many m */
  alarm?: number;
  /** the boss waits inside: it comes out at the final wave, and at once, enraged, when this falls */
  lair?: boolean;
  /** A temple as wide as a clearing: it fells the trees under it and a cell round it. */
  fells?: boolean;
  mech?: MechDef;
  spire?: SpireRight;
  /** the nest of a calamity: it breaks out of the ground and shows its own work (calamity/nest-show.ts) */
  cradle?: boolean;
}

/** It is drawn by its own power's view and rises without a building site. */
export const ownShow = (d: BuildingDef): boolean => !!(d.mech || d.spire || d.cradle);

/** A copy of `d` with every UnitDef field, in one order (absent options undefined). Base, ranked and hero defs all go
 *  through it so `s.def` has a single hidden class: mixed shapes made V8 deopt the per-soldier code. */
export function unitDef(d: UnitDef): UnitDef {
  return {
    key: d.key,
    name: d.name,
    gold: d.gold,
    wood: d.wood,
    pop: d.pop,
    requires: d.requires,
    hp: d.hp,
    regen: d.regen,
    mana: d.mana,
    manaRegen: d.manaRegen,
    range: d.range,
    sight: d.sight,
    dmg: d.dmg,
    rate: d.rate,
    spd: d.spd,
    bt: d.bt,
    tint: d.tint,
    sc: d.sc,
    boost: d.boost,
    hero: d.hero,
    summon: d.summon,
    atkType: d.atkType,
    armorType: d.armorType,
    armor: d.armor,
    crit: d.crit,
    critMul: d.critMul,
    evade: d.evade,
    melee: d.melee,
    splash: d.splash,
    recovery: d.recovery,
    taunt: d.taunt,
    flee: d.flee,
    guest: d.guest,
  };
}

/** A copy of `d` with every BuildingDef field, in one order (absent options undefined): `b.def` keeps one hidden class
 *  so the per-step building and projectile code stays optimized (as `unitDef`). */
export function buildingDef(d: BuildingDef): BuildingDef {
  return {
    key: d.key,
    requires: d.requires,
    name: d.name,
    gold: d.gold,
    wood: d.wood,
    sight: d.sight,
    w: d.w,
    depth: d.depth,
    hp: d.hp,
    bt: d.bt,
    pop: d.pop,
    ig: d.ig,
    iw: d.iw,
    terr: d.terr,
    h: d.h,
    wall: d.wall,
    trains: d.trains,
    shop: d.shop,
    flammable: d.flammable,
    light: d.light,
    garrison: d.garrison,
    water: d.water,
    note: d.note,
    essence: d.essence,
    bone: d.bone,
    soul: d.soul,
    ie: d.ie,
    seed: d.seed,
    foeGap: d.foeGap,
    siteHp: d.siteHp,
    armorType: d.armorType,
    armor: d.armor,
    burnPct: d.burnPct,
    alarm: d.alarm,
    lair: d.lair,
    mech: d.mech,
    fells: d.fells,
    spire: d.spire,
    cradle: d.cradle,
    range: d.range,
    minRange: d.minRange,
    dmg: d.dmg,
    rate: d.rate,
    splash: d.splash,
    multi: d.multi,
    atkType: d.atkType,
  };
}
