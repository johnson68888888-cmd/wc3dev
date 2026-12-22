// The four heroes' twelve casts, each into a fresh pack of zombies.
import { HERO_KINDS, HEROES, type HeroKind } from '../data/hero.ts';
import { SKILL, type SkillKey } from '../data/skills.ts';
import { UDEF } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { heroSpawned, heroUnit } from '../heroes/hero.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { zClear, zIndex, zSpawn } from '../zombies/zombies.ts';
import { type Drill, SPOT } from './drill-fixture.ts';

const PACK = 24;
const AHEAD = 5;
/** The shield skills stand in the middle of the pack. */
const AMID: Partial<Record<SkillKey, number>> = { bulwark: 1.6, unbowed: 1.6 };
/** Rounds of the casts that take longer than the others. */
const SECONDS: Partial<Record<SkillKey, number>> = {
  flare: 7,
  bulwark: 7,
  unbowed: 7,
  windwalk: 5,
  bladestorm: 6.5,
  raiseghoul: 5,
  frostwyrm: 7.5,
};

function pack(ahead: number): void {
  zClear();
  for (let k = 0; k < PACK; k++) {
    const a = k * 2.4;
    const d = 1.2 + (k % 6) * 0.8;
    zSpawn(k % 7 ? ZTYPE.walker : ZTYPE.fat, SPOT.x + ahead + Math.sin(a) * d, SPOT.z + Math.cos(a) * d);
  }
  zIndex();
}

function play(key: SkillKey): void {
  const s = heroUnit();
  if (!s) return;
  for (const u of SOL) if (u !== s) u.alive = false;
  s.x = s.px = G.hero.x = SPOT.x;
  s.z = s.pz = G.hero.z = SPOT.z;
  s.yaw = s.pyaw = Math.PI / 2;
  s.hp = s.def.hp;
  G.loot.drops.length = 0;
  pack(AMID[key] ?? AHEAD);
  // only the skill on show is ready
  for (const other of HEROES[G.hero.kind].skills) G.hero.cd[other] = other === key ? 0 : 1e6;
  G.hero.mp = s.def.mana;
  command({ t: 'cast', skill: key, x: SPOT.x + AHEAD, z: SPOT.z });
}

function drill(kind: HeroKind): Drill {
  const { unit, skills } = HEROES[kind];
  const casts = skills.filter((k) => SKILL[k].use !== 'passive');
  return {
    name: UDEF[unit].name,
    moves: casts.map((k) => ({ name: SKILL[k].name, seconds: SECONDS[k] ?? 3.5 })),
    view: [17, 1, 0.35, 0.62, 2.5],
    enter() {
      heroSpawned(uSpawn(unit, SPOT.x, SPOT.z));
      for (const k of skills) G.hero.skills[k] = SKILL[k].learnAt.length;
    },
    play: (k) => play(casts[k]),
  };
}

export const heroDrills = (): Drill[] => HERO_KINDS.map(drill);
