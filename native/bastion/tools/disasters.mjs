// Convert the live calamity catalog to stable actor rows. All distances in the moves are local to the rig.
import { SFX_CALAMITY } from '../../../games/bastion3d/src/assets/sfx/sfx-calamity.ts';
import { calamityClip } from '../../../games/bastion3d/src/data/calamity.ts';
import { CLEAVE, ECLIPSE, SUNDER } from '../../../games/bastion3d/src/data/calamity-eclipse.ts';
import { DECREE, EMPEROR, UPROOT } from '../../../games/bastion3d/src/data/calamity-emperor.ts';
import { ENGINE, FURY, HEARTBEATS } from '../../../games/bastion3d/src/data/calamity-engine.ts';
import { BITE, JAWS, MATRIARCH } from '../../../games/bastion3d/src/data/calamity-matriarch.ts';
import { NATURES } from '../../../games/bastion3d/src/data/calamity-natures.ts';
import { KINDS } from '../../../games/bastion3d/src/data/calamity-nests.ts';
import { CALAMITY_BLOWS, chargesFor } from '../../../games/bastion3d/src/data/calamity-sound.ts';
import { BOND, HARD, SPOILS, TASTES, WEIGHT, WOUNDS } from '../../../games/bastion3d/src/data/calamity-war.ts';
import { TALONS, VIGIL, WIDOW } from '../../../games/bastion3d/src/data/calamity-widow.ts';
import { ARMOR_TYPES, ATTACK_TYPES } from '../../../games/bastion3d/src/data/damage.ts';

const ultimates = ['Uproot', 'Sunder', 'Banquet', 'Devour', 'Beats'];
const strikes = ['Decree', 'Cleave', 'Talons', 'Bite', 'Fury'];
const impacts = [['uproot'], ['sunder'], ['vigil'], ['jaws'], ['throb', 'lane', 'slug', 'echo']];
const basic = [['prick', 'prick'], ['cleft'], ['claw', 'claw', 'claw'], ['chomp'], ['jab', 'upheave', 'hammer']];
const attacks = [EMPEROR, ECLIPSE, WIDOW, MATRIARCH, ENGINE];

function sequence(id, move, markers) {
  const clip = calamityClip(id, move);
  const hits = clip.hits ?? [];
  const rows = [...(chargesFor(id, move) ?? [])];
  for (const [j, key] of markers.entries()) {
    for (const [offset, sound] of CALAMITY_BLOWS[key] ?? []) {
      if (j < hits.length) rows.push([hits[j] + offset, sound]);
    }
  }
  for (const [, name] of rows) if (!SFX_CALAMITY[`calamity:${name}`]) throw Error(`Missing calamity sound ${name}`);
  const info = NATURES[id].moves[move];
  return { key: move, ...clip, ...info, hits, at: clip.at ?? [], sounds: rows.sort((a, b) => a[0] - b[0]) };
}
const pack = (id, i) => {
  const d = NATURES[id];
  const s = d.scale;
  const clipKeys = ['Idle', 'Walk', 'Death', ultimates[i], strikes[i]];
  const clips = clipKeys.map((k, j) => sequence(id, k, j === 3 ? impacts[i] : j === 4 ? basic[i] : []));
  return {
    id,
    clips,
    name: d.name,
    scale: s,
    turn: d.turn,
    speed: d.speed * s,
    reach: d.close * s,
    tall: d.tall * s,
    sight: d.sight * s,
    rest: d.rest,
    weight: WEIGHT[id],
    taste: TASTES[id],
    hp: d.hp * WEIGHT[id].life,
    damage: attacks[i].dmg,
    body: d.trunk.body * s,
  };
};
export const war = {
  forms: KINDS.map(pack),
  hard: HARD,
  bond: BOND,
  wounds: WOUNDS,
  spoils: SPOILS,
  atlas: SFX_CALAMITY,
  siege: ATTACK_TYPES.indexOf('siege'),
  slab: UPROOT,
  fault: SUNDER,
  vigil: VIGIL,
  jaws: JAWS,
  beats: HEARTBEATS,
  decree: DECREE,
  cleave: CLEAVE,
  talons: TALONS,
  bite: BITE,
  fury: FURY,
};
export function appendLords(units) {
  if (units.length !== 19) throw Error('Calamity save ordinals changed');
  for (const d of war.forms) {
    units.push({
      name: d.name,
      key: d.id,
      role: d.id,
      hp: d.hp,
      body: d.body,
      speed: d.speed,
      factor: 1,
      scale: [d.scale, d.scale],
      height: d.tall / d.scale,
      stride: d.clips[1].stride * d.scale,
      attack: war.siege,
      shield: ARMOR_TYPES.indexOf('hero'),
      armor: 0,
      damage: d.damage,
      rate: d.clips[4].seconds,
      range: d.reach,
      bdmg: d.damage,
      mul: 1,
      gold: SPOILS.gold,
      gear: [],
      lord: true,
    });
  }
}
