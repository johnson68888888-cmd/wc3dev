// The neutral roster shares its balance data and equipped rigs with the map editor.
import { COURT_SCALE } from '../../../games/bastion3d/src/data/court-wild.ts';
import { ARMOR_TYPES, ATTACK_TYPES } from '../../../games/bastion3d/src/data/damage.ts';
import { BROOD_STATS, WILD_STATS } from '../../../games/bastion3d/src/data/foe-stats.ts';
import { fieldModel, WILDLIFE, woodlandModel } from '../../../games/bastion3d/src/data/frontier.ts';
import { GUARD_RANK, GUARD_STATS, HALL_POSTS } from '../../../games/bastion3d/src/data/hall-posts.ts';
import { HOST } from '../../../games/bastion3d/src/data/legion.ts';
import { RANK_LOOT } from '../../../games/bastion3d/src/data/loot.ts';
import { lordCamp, lordOf } from '../../../games/bastion3d/src/data/lords.ts';
import { FORGE_SIZE } from '../../../games/bastion3d/src/data/sky-units.ts';
import { ZRANK } from '../../../games/bastion3d/src/data/zombies.ts';

function visitor(id, row, url, scale, stride, yaw = -Math.PI / 2) {
  const rank = GUARD_RANK[id] ?? WILDLIFE[id]?.rank ?? lordCamp(id)?.rank ?? ZRANK.leader;
  return {
    id,
    url,
    reward: RANK_LOOT[rank] ?? 'camp',
    key: `visitor-${id}`,
    name: row.name,
    hp: row.hp,
    armor: row.armor,
    body: row.body ?? row.sc * 0.2,
    shield: ARMOR_TYPES.indexOf(row.armorType),
    damage: row.dmg,
    attack: ATTACK_TYPES.indexOf(row.atkType),
    rate: row.rate,
    range: row.range,
    bdmg: row.bdmg ?? row.dmg,
    speed: row.spd,
    scale: [scale, scale],
    stride: stride ?? Math.max(1.25, row.sc * 0.8),
    gear: [],
    needs: [],
    yaw,
  };
}
function wild(id, row, model) {
  const cfg = fieldModel(model);
  const wood = woodlandModel(model);
  return visitor(
    id,
    row,
    (wood ? 'thornwood/' : 'canyon/') + model,
    cfg.scale,
    cfg.scale * cfg.actor.stride,
    wood ? -Math.PI / 2 : 0,
  );
}
const brood = HOST.find((a) => a.id === 'C02');
const crews = new Set(Object.values(HALL_POSTS).flatMap((h) => h.crew));
function ally(id) {
  const arc = id.startsWith('arc-');
  const sky = id[0] === 'U' || (id[0] === 'J' && id !== 'JA');
  const folder = arc ? 'arcane' : sky ? 'sky' : 'tide';
  return visitor(id, GUARD_STATS[id], `${folder}/${id.replace('arc-', '')}`, sky ? FORGE_SIZE : (COURT_SCALE[id] ?? 1));
}
export const visitors = [
  ...BROOD_STATS.map((row, i) => ({ ...visitor(`chief${i}`, row, 'legion/C02', 1, brood.stride), tall: brood.height })),
  ...Object.keys(WILDLIFE).map((id) => wild(id, WILD_STATS[id], id)),
  ...['caldera', 'crown-stag'].map((id) => wild(id, lordOf(lordCamp(id).rank), id)),
  ...Array.from(crews, ally),
];
export function party(d) {
  if (d.hall) return HALL_POSTS[d.hall].crew;
  if (d.wild) return Array(WILDLIFE[d.wild].count).fill(d.wild);
  if (lordCamp(d.id)) return [d.id];
  return [];
}
