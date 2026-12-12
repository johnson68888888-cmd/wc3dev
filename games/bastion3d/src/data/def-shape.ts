// One hidden class per def kind: base, ranked and hero defs are copied through these so every field exists in one
// order (absent options undefined). Hot per-soldier / per-building code reading `s.def` / `b.def` then stays
// monomorphic; mixed shapes made V8 deopt it (cloud audit round 7: army step alloc 11.6 → 8.2 KB).
import type { BuildingDef } from './buildings.ts';
import type { AtkType } from './damage.ts';
import type { UnitDef } from './units.ts';

export type Cost = { gold: number; wood: number };
export interface WeaponStats {
  range?: number;
  minRange?: number;
  dmg?: number;
  rate?: number;
  splash?: number;
  multi?: number;
  atkType?: AtkType;
}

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
    hero: d.hero,
    summon: d.summon,
    atkType: d.atkType,
    armorType: d.armorType,
    armor: d.armor,
    crit: d.crit,
    critMul: d.critMul,
    evade: d.evade,
    melee: d.melee,
    taunt: d.taunt,
    flee: d.flee,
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
    range: d.range,
    minRange: d.minRange,
    dmg: d.dmg,
    rate: d.rate,
    splash: d.splash,
    multi: d.multi,
    atkType: d.atkType,
  };
}
