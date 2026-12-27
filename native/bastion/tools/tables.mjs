// Read the same live balance tables the current game imports. Only the native roster is exported.

import { SFX_ATLAS } from '../../../games/bastion3d/src/assets/sfx/sfx-atlas.ts';
import { BOSS_GLB } from '../../../games/bastion3d/src/data/boss-glb.ts';
import { BLD_RULES } from '../../../games/bastion3d/src/data/building-rules.ts';
import { ARMOR_TYPES, ATTACK_TYPES, dmgMul, HIGH_GROUND } from '../../../games/bastion3d/src/data/damage.ts';
import { FIRE, FIRE_EMBER, FIRE_THROUGH, WIND_SIM } from '../../../games/bastion3d/src/data/fire.ts';
import { FIRE_POT } from '../../../games/bastion3d/src/data/firebearer.ts';
import { LEGION_STATS, SPECIAL_STATS } from '../../../games/bastion3d/src/data/foe-stats.ts';
import {
  DIFFICULTIES,
  DORMANT,
  ECO_TICK,
  FIRST_WAVE,
  FLIGHT,
  START,
  START_RANGER_Z,
  START_RANGERS,
  VISION,
  WAVE_DEF,
  WAVE_GAP,
  WAVES,
} from '../../../games/bastion3d/src/data/game.ts';
import { GLB_HEROES } from '../../../games/bastion3d/src/data/hero-glb.ts';
import { ROT } from '../../../games/bastion3d/src/data/horde-buildings.ts';
import { ELITE, NIGHT, NIGHT_WAVE } from '../../../games/bastion3d/src/data/night.ts';
import { MINISTRY } from '../../../games/bastion3d/src/data/priest.ts';
import { MORTAR } from '../../../games/bastion3d/src/data/siege.ts';
import { BURN } from '../../../games/bastion3d/src/data/status.ts';
import { STORAGE } from '../../../games/bastion3d/src/data/storage.ts';
import { ARMOR_K, ARMOR_SOFT, SOLDIER, UDEF } from '../../../games/bastion3d/src/data/units.ts';
import { VITALS } from '../../../games/bastion3d/src/data/vitals.ts';
import { COLD, WEATHER_SIM } from '../../../games/bastion3d/src/data/weather-sim.ts';
import { WELL } from '../../../games/bastion3d/src/data/well.ts';
import { SPITTER, ZOMBIE, ZT } from '../../../games/bastion3d/src/data/zombies.ts';
import { contracts } from './contracts.mjs';
import { appendLords, war } from './disasters.mjs';
import { heroRules } from './hero.mjs';
import { stores } from './stores.mjs';
import { designs, facility, sites, studies } from './technology.mjs';
import { wild } from './wild.mjs';
export const rigs = ['hero', 'iron', 'blademaster', 'lichking'].map((key) => GLB_HEROES[key]);
const ranks = 'ranger guardsman sniper firebearer mortar priest hero iron blademaster lichking'.split(' ');
const models = [
  ...'ranger-unit guardsman sniper firebearer mortar priest'.split(' '),
  ...'ranger iron-guard blademaster frost-knight'.split(' '),
  ...'walker-a walker-b runner fatty plague-king'.split(' '),
];
function stats(d) {
  return {
    name: d.name,
    hp: d.hp,
    armor: d.armor ?? 0,
    shield: ARMOR_TYPES.indexOf(d.armorType ?? 'fort'),
    damage: d.dmg ?? 0,
    attack: ATTACK_TYPES.indexOf(d.atkType ?? 'normal'),
    rate: d.rate ?? 1,
    range: d.range ?? 0,
    splash: d.splash ?? 0,
    gold: d.gold ?? 0,
    wood: d.wood ?? 0,
    seconds: d.bt ?? 0,
    pop: d.pop ?? 0,
    needs: (d.requires ?? []).map((k) => sites.indexOf(k)),
  };
}
const buildings = sites.map((k) => facility(k, 1, stats, ranks));
function sizes(v) {
  return {
    body: v.body ?? v.rad ?? SOLDIER.rad,
    stride: v.stride ?? SOLDIER.stride,
    scale: Array.isArray(v.sc) ? v.sc : [v.sc, v.sc],
  };
}
const units = models.map((key, i) => {
  const v = i < 10 ? UDEF[ranks[i]] : ZT[Math.max(0, i - 11)];
  const round = [SOLDIER.rangerShot, SOLDIER.arrow, SOLDIER.sniperShot, FIRE_POT.shot, MORTAR.shot][i] ?? SOLDIER.arrow;
  return {
    ...stats(v),
    key,
    role: ranks[i] ?? key,
    ...VITALS[ranks[i]],
    sight: v.sight ?? 0,
    speed: v.spd,
    ...sizes(v),
    bdmg: v.bdmg ?? 0,
    crit: v.crit ?? 0,
    mul: v.critMul ?? 1,
    evade: v.evade ?? 0,
    min: i === 4 ? MORTAR.min : 0,
    splash: i === 3 ? FIRE_POT.r : i === 4 ? MORTAR.shot.splash : 0,
    noise: round.noise,
    taunt: v.taunt ?? 0,
    shot: round.spd,
    arc: round.arc ?? -1,
    high: SOLDIER.shotY,
  };
});
const ghoul = UDEF.ghoul;
const mount = GLB_HEROES.ghoul;
const king = units[14];
king.factor = BOSS_GLB.height / BOSS_GLB.restH;
king.glow = BOSS_GLB.glow;
units.push({
  ...stats(ghoul),
  ...VITALS.ghoul,
  key: 'ghoul',
  role: 'ghoul',
  speed: ghoul.spd,
  body: SOLDIER.rad,
  stride: SOLDIER.stride,
  scale: [ghoul.sc, ghoul.sc],
  factor: mount.perSc / mount.restH,
  glow: mount.bodyGlow,
  mul: 2,
});
for (const [key, a, z, t] of [
  ['spitter', SPECIAL_STATS.spitter, 0, 0],
  ['elite', SPECIAL_STATS.elite, 1, 1],
  ['champion', LEGION_STATS.C01, 2, 2],
]) {
  const body = ZT[z];
  units.push({
    ...stats(a),
    key,
    role: key,
    speed: a.spd,
    bdmg: a.bdmg,
    body: a.body,
    stride: body.stride,
    scale: t ? [ELITE[t].sc, ELITE[t].sc] : body.sc,
    gold: t ? ELITE[t].gold : 0,
    shot: SPITTER.flight.spd,
    arc: SPITTER.flight.arc,
    high: body.hitY,
    mul: 1,
  });
}
if ([...units, ...buildings].some((d) => d.needs.includes(-1))) throw Error('Unknown prerequisite');
appendLords(units);
export const rules = {
  contracts: contracts(stats),
  climateMap: {
    cold: COLD.zSpd,
    weather: Object.values(WEATHER_SIM),
    vision: VISION,
    height: HIGH_GROUND,
    edge: WAVE_DEF.edge,
    jitter: WAVE_DEF.jitter,
  },
  stores: { ...stores, skill: heroRules.spells.map((s) => stores.skill[s.key]) },
  war,
  climate: {
    night: NIGHT,
    elites: NIGHT_WAVE,
    spit: SPITTER,
    fire: FIRE,
    through: FIRE_THROUGH,
    well: WELL,
    ember: FIRE_EMBER,
    mortar: MORTAR.fire,
    wind: WIND_SIM,
    rot: ROT,
  },
  studies,
  wild,
  designs: designs(stats, ranks),
  champion: heroRules,
  levels: DIFFICULTIES.slice(0, 3),
  flight: FLIGHT,
  soldier: SOLDIER,
  burn: { ...BURN, attack: ATTACK_TYPES.indexOf(BURN.atk) },
  buildings,
  units,
  start: START,
  rangers: START_RANGERS,
  distance: START_RANGER_Z,
  income: ECO_TICK,
  first: FIRST_WAVE,
  gap: WAVE_GAP,
  waves: WAVES,
  wave: WAVE_DEF,
  build: BLD_RULES,
  zombie: ZOMBIE,
  sleep: DORMANT,
  storage: STORAGE,
  ministry: MINISTRY,
  armor_k: ARMOR_K,
  soft: ARMOR_SOFT,
  matrix: ATTACK_TYPES.map((a) => ARMOR_TYPES.map((b) => dmgMul(a, b))),
};
export const sounds = Object.fromEntries(
  ['twang', 'slash', 'boom', 'hammer', 'build', 'crash', 'horn', 'coin', 'deny', 'splat', 'crack', 'bell'].map((k) => [
    k,
    SFX_ATLAS[k][0],
  ]),
);
