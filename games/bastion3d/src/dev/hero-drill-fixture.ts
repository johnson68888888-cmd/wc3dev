// The four heroes' twelve casts, each into a fresh pack of zombies, and what their weapons do at +10.
import { MAT_KEYS, UPGRADE } from '../data/forge.ts';
import { HERO_KINDS, HEROES, type HeroKind } from '../data/hero.ts';
import { MELEE_WEAPON } from '../data/items.ts';
import { Q } from '../data/quality.ts';
import { SKILL, type SkillKey } from '../data/skills.ts';
import { UDEF } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { upApply } from '../gear/forge.ts';
import { heroRefresh, heroSpawned, heroUnit } from '../heroes/hero.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { SOL, type Soldier, uSpawn } from '../units/units.ts';
import { Z, zClear, zIndex, zSpawn } from '../zombies/zombies.ts';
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

/** The hero alone on his spot, no skill ready. */
function stand(): Soldier | undefined {
  const s = heroUnit();
  if (!s) return;
  for (const u of SOL) if (u !== s) u.alive = false;
  s.x = s.px = G.hero.x = SPOT.x;
  s.z = s.pz = G.hero.z = SPOT.z;
  s.yaw = s.pyaw = Math.PI / 2;
  s.hp = s.def.hp;
  G.loot.drops.length = 0;
  for (const k of HEROES[G.hero.kind].skills) G.hero.cd[k] = 1e6;
  return s;
}

function play(key: SkillKey): void {
  const s = stand();
  if (!s) return;
  arm(G.hero.kind, 0);
  pack(AMID[key] ?? AHEAD);
  // only the skill on show is ready
  G.hero.cd[key] = 0;
  G.hero.mp = s.def.mana;
  command({ t: 'cast', skill: key, x: SPOT.x + AHEAD, z: SPOT.z });
}

const BASE = { watcher: 'bow', ...MELEE_WEAPON } as const;
/** A weapon one rank below its last, or the skills' bare hands. */
function arm(kind: HeroKind, rank: number): void {
  G.hero.items[0] = rank ? { base: BASE[kind], q: Q.purple, lv: 8, aff: [] } : null;
  G.hero.upgrades[kind][0] = rank;
  heroRefresh();
}
/** +10 on an anvil of its own: the rite is what the game shows, the pack waits outside it. */
function awaken(kind: HeroKind): void {
  stand();
  zClear();
  arm(kind, UPGRADE.max - 1);
  for (const k of MAT_KEYS) G.mats[k] = 999;
  upApply(0);
}
/** The awakened weapon at work: targets that neither fall nor fight back. */
function strike(kind: HeroKind): void {
  stand();
  arm(kind, UPGRADE.max);
  pack(kind === 'watcher' ? 8 : 2.6);
  Z.stun.fill(60, 0, Z.n);
  Z.stunFull.fill(60, 0, Z.n);
  Z.hp.fill(5e4, 0, Z.n);
  Z.mhp.fill(5e4, 0, Z.n);
}

function drill(kind: HeroKind): Drill {
  const { unit, skills } = HEROES[kind];
  const casts = skills.filter((k) => SKILL[k].use !== 'passive');
  return {
    name: UDEF[unit].name,
    moves: [
      ...casts.map((k) => ({ name: SKILL[k].name, seconds: SECONDS[k] ?? 3.5 })),
      { name: '觉醒', seconds: 4 },
      { name: '觉醒普攻', seconds: 6 },
    ],
    view: [17, 1, 0.35, 0.62, 2.5],
    enter() {
      heroSpawned(uSpawn(unit, SPOT.x, SPOT.z));
      for (const k of skills) G.hero.skills[k] = SKILL[k].learnAt.length;
    },
    play(k) {
      if (k < casts.length) play(casts[k]);
      else if (k === casts.length) awaken(kind);
      else strike(kind);
    },
  };
}

export const heroDrills = (): Drill[] => HERO_KINDS.map(drill);
