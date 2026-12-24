// How hard the five are, measured (design/calamity-war.md): a hero of level ten in full gear at +10, a grown army and a
// grown city against one calamity or more. Scripts play the hero; nothing here says anything about the autopilot.
import { rng } from '@wc3dev/core';
import { type Building, footprint, placeBuilding } from '../buildings/buildings.ts';
import type { Calamity } from '../calamity/calamity.ts';
import { BDEF } from '../data/buildings.ts';
import { UPGRADE } from '../data/forge.ts';
import { HERO, HEROES, type HeroKind } from '../data/hero.ts';
import { HERO_PLAN } from '../data/hero-ai.ts';
import { Q } from '../data/quality.ts';
import { SKILL, type SkillKey } from '../data/skills.ts';
import type { UnitKey } from '../data/units.ts';
import { type Gear, gearSlot, rollGear } from '../gear/gear.ts';
import { heroRefresh, heroSpawned, heroUnit } from '../heroes/hero.ts';
import { castCheck, learnApply, learnCheck, skillPoints, talentApply } from '../heroes/hero-skills.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import type { ZombieId } from '../sim/ids.ts';
import { heroPower } from '../units/power.ts';
import { SOL, type Soldier, uSpawn } from '../units/units.ts';
import { computeFlow } from '../world/flow.ts';
import { CAMP, CELL, gBlock, HALF } from '../world/grid.ts';
import { Z, zRowOf } from '../zombies/zombies.ts';
import { placeOf } from './seal-fixture.ts';
import { wallRing } from './test-fixtures.ts';

/** Item level of a last wave's spoils, and how many of them each slot is chosen from. */
const GEAR = { lv: 9, rolls: 3 } as const;
function dress(): void {
  const r = rng(17);
  const { items, upgrades, kind } = G.hero;
  upgrades[kind].fill(UPGRADE.max);
  const best = Array.from({ length: HERO.slots }, () => 0);
  for (let k = 0; k < GEAR.rolls * HERO.slots; k++) {
    const g: Gear = rollGear(k % 3 ? Q.orange : Q.purple, GEAR.lv, r);
    const slot = gearSlot(g);
    const old = items[slot];
    items[slot] = g;
    const power = heroPower();
    if (power > best[slot]) best[slot] = power;
    else items[slot] = old;
  }
}
/** The hero of `kind` at (x, z) as strong as a match makes one. */
export function champion(kind: HeroKind, x: number, z: number): Soldier {
  Object.assign(G.hero, { summoned: false, level: HERO.maxLevel });
  const s = uSpawn(HEROES[kind].unit, x, z, HUMAN);
  heroSpawned(s);
  const { skills, talents } = HERO_PLAN[kind];
  for (let k = 0; k < 20 && skillPoints() > 0; k++) for (const key of skills) if (!learnCheck(key)) learnApply(key);
  for (const [tier, pick] of talents.entries()) talentApply(tier, pick);
  dress();
  heroRefresh();
  s.hp = s.def.hp;
  G.hero.mp = s.def.mana;
  return s;
}
const ROW: readonly [UnitKey, number][] = [
  ['guardsman', 22],
  ['ranger', 16],
  ['sniper', 14],
  ['priest', 8],
];
/** Sixty men of a late game round (x, z), facing (tx, tz): shields before, guns and healers behind. */
export function grownArmy(x: number, z: number, tx: number, tz: number): Soldier[] {
  G.tech.weapon = G.tech.armor = 3;
  const a = Math.atan2(tx - x, tz - z);
  const [s, c] = [Math.sin(a), Math.cos(a)];
  let k = 0;
  return ROW.flatMap(([key, n]) =>
    Array.from({ length: n }, () => {
      const [back, side] = [Math.floor(k / 10) * 1.1, ((k++ % 10) - 4.5) * 1.1];
      return uSpawn(key, x - s * back + c * side, z - c * back - s * side, HUMAN);
    }),
  );
}
/** The hero casts whatever is ready at m. */
function cast(m: Calamity): void {
  const [x, z] = placeOf(m);
  for (const skill of HEROES[G.hero.kind].skills as readonly SkillKey[])
    if (SKILL[skill].use !== 'passive' && !castCheck(skill, x, z)) command({ t: 'cast', skill, x, z });
}
/** Everybody in `men` goes for m. */
export function setOn(men: readonly Soldier[], m: Calamity): void {
  const i = zRowOf(m.key, -1);
  const ids = men.filter((s) => s.alive).map((s) => s.id);
  if (i >= 0 && ids.length) command({ t: 'attack', ids, zid: Z.id[i] as ZombieId });
}
/** Seconds before a blow in which one who minds the warnings leaves the ground it falls on. */
const WARNED = 1.3;
/** m has begun something and it has not landed yet. */
function warns(m: Calamity): boolean {
  if (m.still || m.down || m.buried) return false;
  const { hits = [], seconds } = m.clipOf();
  const next = hits.find((h) => h > m.t);
  return next === undefined ? m.t < seconds * 0.5 && !hits.length : next - m.t < WARNED * m.rate;
}
/** One order to the hero: stand and strike, or keep out of what is foretold. */
export function playHero(m: Calamity, minds: boolean): void {
  const s = heroUnit();
  if (!s) return;
  cast(m);
  if (!minds || !warns(m)) {
    setOn([s], m);
    return;
  }
  // out to the side and away
  const [x, z] = placeOf(m);
  const a = Math.atan2(s.x - x, s.z - z) + 0.7;
  command({ t: 'order', ids: [s.id], kind: 'move', x: s.x + Math.sin(a) * 9, z: s.z + Math.cos(a) * 9 });
}
type Gun = 'tower' | 'ballista' | 'frost' | 'catapult' | 'house' | 'saw';
const GUNS: readonly (readonly [Gun, number, number])[] = [
  ['tower', 13.5, 14],
  ['ballista', 10, 6],
  ['frost', 7, 4],
  ['catapult', 7, 4],
  ['house', 14.5, 12],
  ['saw', 11.5, 5],
];
/** A grown city: walls all round, masonry and works at their last level, guns, houses and mills inside. */
export function grownCity(half = 17): Building[] {
  G.projects = { tower: 3, ballista: 2, catapult: 2, cc: 3 };
  G.tech.fort = G.tech.weapon = 3;
  const [x, z] = [Math.round(CAMP.x) + HALF, Math.round(CAMP.z) + HALF];
  const ring = wallRing('swall', x - half, z - half, x + half - 1, z + half - 1);
  const guns = GUNS.flatMap(([key, r, n]) =>
    Array.from({ length: n }, (_, k) => [key, r, (k * 2 * Math.PI) / n + 0.3] as const),
  );
  const built: Building[] = [];
  for (const [key, r, a] of guns) {
    const [px, pz] = [CAMP.x + Math.sin(a) * r, CAMP.z + Math.cos(a) * r];
    const { cells } = footprint(BDEF[key], px, pz);
    if (cells.every((c) => c >= 0 && gBlock[c] === CELL.free)) built.push(placeBuilding(key, px, pz, true));
  }
  computeFlow();
  return [...ring, ...built];
}
export const living = (men: readonly Soldier[]): number => men.filter((s) => s.alive).length;
export const everybody = (): Soldier[] => SOL.filter((s) => s.alive);
