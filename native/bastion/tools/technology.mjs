// The native save format uses stable ordinals. A new subject must be appended deliberately.
import { BLD_RULES } from '../../../games/bastion3d/src/data/building-rules.ts';
import { BDEF } from '../../../games/bastion3d/src/data/buildings.ts';
import { garrisonPerch, perchScale } from '../../../games/bastion3d/src/data/garrison-slots.ts';
import {
  REFINE,
  SPECIALTY,
  TECH_BONUS,
  TECH_DEF,
  TECH_MAX,
  TECH_TIME,
} from '../../../games/bastion3d/src/data/research.ts';
import { BOLT_LIFT, catapultMount, SHOTS, towerLift } from '../../../games/bastion3d/src/data/shots.ts';
import { DOCTRINE_FX, DOCTRINE_TIME, DOCTRINES, PROJECTS } from '../../../games/bastion3d/src/data/studies.ts';
import { GARRISON, RANK_CRIT_MUL, RANKS } from '../../../games/bastion3d/src/data/units.ts';
import {
  FIRE_STONE,
  GATE_CONVERT,
  REPAIR_BASE,
  UPG,
  WALL_UP,
  WINTER_TIME,
} from '../../../games/bastion3d/src/data/upgrades.ts';

const city =
  'cc house saw barracks tower wall swall ballista catapult warehouse altar dock well brazier frost shop gate';
export const sites = [...city.split(' '), 'mercenaryCamp', 'lordAltar'];
const projects = 'cc house saw dock tower ballista catapult'.split(' ');
const topics = 'weapon armor fort'.split(' ');
const manuals = 'shield pierce barb alchemy quiet beacon militia merlon oil'.split(' ');
const title = [
  ['攻击力', '攻击速度'],
  ['护甲', '生命值'],
  ['建筑耐久', '防御射程'],
];
function study(key, index) {
  const tech = TECH_DEF[key];
  const manual = DOCTRINES[key];
  const place = sites.indexOf((tech ?? manual)?.building ?? key);
  if (place < 0) throw Error(`Unmapped study ${key}`);
  if (tech)
    return {
      key,
      place,
      name: tech.name,
      picks: SPECIALTY[key],
      detail: title[index],
      fees: tech.cost.map((c) => [c.gold, c.wood, TECH_TIME]),
    };
  if (manual)
    return {
      key,
      place,
      name: manual.name,
      keep: manual.keep,
      detail: manual.effect,
      fees: [[manual.gold, manual.wood, DOCTRINE_TIME]],
    };
  return { key, place, name: key === 'cc' ? '城防扩建' : BDEF[key].name, fees: PROJECTS[key] };
}
export const studies = {
  subjects: [...topics, ...manuals, ...projects].map(study),
  refine: REFINE,
  bonus: TECH_BONUS,
  fx: DOCTRINE_FX,
  max: TECH_MAX,
  garrison: GARRISON,
  ranks: RANKS,
  rankMul: RANK_CRIT_MUL,
  shots: SHOTS,
  stone: FIRE_STONE,
  gate: GATE_CONVERT,
  wall: WALL_UP,
  winter: WINTER_TIME,
  capital: REPAIR_BASE.cc,
};
function details(b, ranks) {
  return {
    zone: b.terr ?? 0,
    income: [b.ig ?? 0, b.iw ?? 0],
    min: b.minRange ?? 0,
    train: (b.trains ?? []).map((k) => ranks.indexOf(k)).filter((i) => i !== -1),
    multi: b.multi ?? 1,
    garrison: b.garrison ?? 0,
    sight: b.sight ?? 0,
    light: b.light ?? false,
    flammable: b.flammable ?? 0,
    note: b.note ?? '',
  };
}
function artillery(key, level) {
  const round =
    { frost: SHOTS.frost, ballista: SHOTS.bolt, catapult: SHOTS.stone, dock: SHOTS.stone }[key] ?? SHOTS.arrow;
  let high = SHOTS.arrowY;
  if (key === 'tower') high += towerLift(level);
  if (key === 'ballista') high = SHOTS.boltY + (level > 1 ? BOLT_LIFT : 0);
  if (key === 'catapult') high = catapultMount(level > 1).y;
  return { shot: round.spd, arc: round.arc ?? -1, high, noise: round.noise };
}
export function facility(key, level, stats, ranks) {
  const b = { ...BDEF[key], ...(level > 1 ? UPG[key][level - 2] : {}) };
  const seats = Array.from({ length: (b.garrison ?? 0) + (key === 'tower' ? DOCTRINE_FX.merlon.posts : 0) }, (_, i) =>
    garrisonPerch(key, i, level),
  );
  const height = b.h + (key === 'tower' ? towerLift(level) : 0);
  return {
    ...stats(b),
    key,
    model: b.model ?? key,
    level,
    ...details(b, ranks),
    ...artillery(key, level),
    width: b.w,
    depth: b.depth ?? b.w,
    height,
    saw: [
      b.sawReach ?? BLD_RULES.sawReach,
      b.sawTrees ?? BLD_RULES.sawTrees,
      b.treesPerWood ?? BLD_RULES.treesPerWood,
      b.sawWood ?? BLD_RULES.sawWood,
    ],
    perches: seats,
    perchScale: perchScale(key),
  };
}
export function designs(stats, ranks) {
  return sites.map((k) => (UPG[k] ?? []).map((_, i) => facility(k, i + 2, stats, ranks)));
}
