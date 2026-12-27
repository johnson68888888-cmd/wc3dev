// Extend recruitment with the map contracts. Rendering identifiers are independent of the combat faction.
import { ARCANE_PACT, ARCANE_TROOPS } from '../../../games/bastion3d/src/data/arcane-hires.ts';
import { COURT_PACT, COURT_TROOPS, UNIT_CAP } from '../../../games/bastion3d/src/data/court-hires.ts';
import {
  DWARVES,
  fieldModel,
  HIRES,
  RECRUITS,
  WARDENS,
  woodlandModel,
} from '../../../games/bastion3d/src/data/frontier.ts';
import { SOLDIER_BODY } from '../../../games/bastion3d/src/data/girth.ts';
import { GROVE_PACT, LORD_UNITS, PACT } from '../../../games/bastion3d/src/data/lords.ts';
import { MORTAR } from '../../../games/bastion3d/src/data/siege.ts';
import { SKY_PACT, SKY_TROOPS } from '../../../games/bastion3d/src/data/sky-hires.ts';
import { SOLDIER, UDEF } from '../../../games/bastion3d/src/data/units.ts';
import { VITALS } from '../../../games/bastion3d/src/data/vitals.ts';

const pact = {
  caldera: PACT,
  'crown-stag': GROVE_PACT,
  'abyss-empress': COURT_PACT,
  'sky-emperor': SKY_PACT,
  'arcane-lord': ARCANE_PACT,
};
const portraits = [
  ['frontier', 7, 1, DWARVES],
  ['woodland', 7, 1, [...WARDENS, 'tomb-oak']],
  ['stag', 1, 1, ['crown-stag']],
  ['pact', 2, 1, ['caldera', 'colossus']],
  ['court', 6, 1, [...COURT_TROOPS, ...COURT_PACT]],
  ['machines', 5, 2, [...SKY_TROOPS, ...SKY_PACT]],
  ['mages', 5, 3, [...ARCANE_TROOPS, ...ARCANE_PACT]],
];
function icon(key) {
  const row = portraits.find((p) => p[3].includes(key));
  if (!row) throw Error(`Missing icon ${key}`);
  const [atlas, w, h, items] = row;
  return [atlas, w, h, items.indexOf(key)];
}
function rig(key, d) {
  if (d.guest) return { copy: d.guest.id };
  if (['tomb-oak', 'crown-stag', 'caldera'].includes(key)) return { copy: key };
  const name = key === 'colossus' ? 'magma-colossus' : key;
  const wood = woodlandModel(name);
  const v = fieldModel(name);
  return {
    url: (wood ? 'thornwood/' : 'canyon/') + name,
    gear: [],
    yaw: wood ? -Math.PI / 2 : 0,
    stride: v.actor.stride * v.scale,
  };
}
function member(stats, key) {
  const d = UDEF[key];
  const art = rig(key, d);
  const tower = LORD_UNITS.includes(key);
  const origin = Object.keys(tower ? pact : RECRUITS).find((k) => (tower ? pact : RECRUITS)[k].includes(key));
  if (!origin) throw Error(`Missing contract ${key}`);
  const shell = key === 'dwarf-mortar';
  const bullet = key === 'dwarf-gunner';
  const shot = shell ? MORTAR.shot : bullet ? SOLDIER.sniperShot : SOLDIER.arrow;
  const size = d.sc;
  return {
    ...stats(d),
    ...VITALS[key],
    key: `hire-${key}`,
    role: key,
    contract: true,
    scale: [size, size],
    body: SOLDIER_BODY[key],
    sight: d.sight,
    speed: d.spd,
    crit: d.crit ?? 0,
    mul: d.critMul ?? 1,
    evade: d.evade ?? 0,
    taunt: d.taunt ?? 0,
    origin,
    cap: tower ? 1 : (UNIT_CAP[key] ?? 0),
    unique: tower,
    icon: icon(key),
    high: SOLDIER.shotY,
    min: shell ? MORTAR.min : 0,
    splash: shell ? shot.splash : 0,
    melee: !!d.melee,
    shot: shot.spd,
    arc: shot.arc ?? -1,
    noise: shot.noise,
    ...art,
  };
}
export const contracts = (stats) => [...HIRES, ...LORD_UNITS].map((k) => member(stats, k));
