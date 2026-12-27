// World champions keep their authored masks, recovery, cast rhythm and sound slices on both teams.
import { SFX_CASTS } from '../../../games/bastion3d/src/assets/sfx/sfx-casts.ts';
import {
  BOLIDE,
  CALDERA_BLOW,
  CALDERA_DAMAGE,
  CAST_TIME,
  FLAME_AURA,
  FURNACE,
  MOUNTAIN_LORD,
  NOVA,
  RIFT,
  SPELLS,
  TARGETS,
  VOLLEY,
} from '../../../games/bastion3d/src/data/caldera.ts';
import { poseAt } from '../../../games/bastion3d/src/data/caldera-beat.ts';
import { LORD_SOUND } from '../../../games/bastion3d/src/data/caldera-sound.ts';
import { ATTACK_TYPES, SPELL_ATK } from '../../../games/bastion3d/src/data/damage.ts';
import { STAG_END, STAG_STRIKE } from '../../../games/bastion3d/src/data/stag-beat.ts';
import { STAG_BLOW, STAG_PULL } from '../../../games/bastion3d/src/data/stag-sound.ts';
import {
  BLOOD_THIRST,
  HORN_RUSH,
  STAG_AI,
  STAG_CASTS,
  THORN_BLOOM,
  THORN_TIDE,
} from '../../../games/bastion3d/src/data/thornwood-skills.ts';

const fire = VOLLEY.map((key) => ({
  name: SPELLS[key],
  damage: CALDERA_DAMAGE[key],
  duration: CAST_TIME[key],
  contact: [RIFT.start, BOLIDE.first, NOVA.start][VOLLEY.indexOf(key)] * CAST_TIME[key],
  poses: Array.from({ length: Math.ceil(CAST_TIME[key] * 20) + 1 }, (_, i) => poseAt(key, i / 20) / CAST_TIME[key]),
  sound: LORD_SOUND[key].map(([t, name]) => [t, `lord:${name}`]),
}));
const stag = STAG_CASTS.map((d, i) => ({
  ...d,
  duration: STAG_END[i],
  contact: STAG_STRIKE[i],
  sound: [
    [0, STAG_PULL[i]],
    [STAG_STRIKE[i], STAG_BLOW[i]],
  ],
}));
export const wild = {
  magic: ATTACK_TYPES.indexOf('magic'),
  chaos: ATTACK_TYPES.indexOf(SPELL_ATK),
  atlas: SFX_CASTS,
  fire,
  stag,
  scale: MOUNTAIN_LORD.sc,
  heat: FLAME_AURA,
  forge: FURNACE,
  rift: RIFT,
  bolide: BOLIDE,
  targets: TARGETS.map(({ x, z }) => [x, z]),
  nova: NOVA,
  blow: CALDERA_BLOW,
  thorns: THORN_TIDE,
  bloom: THORN_BLOOM,
  rush: HORN_RUSH,
  thirst: BLOOD_THIRST,
  choose: STAG_AI,
};
