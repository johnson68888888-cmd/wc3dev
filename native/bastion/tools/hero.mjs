// Compile the shipped hero rules into fixed-index rank rows for Godot and the combat kernel.

import { SFX_COMBAT } from '../../../games/bastion3d/src/assets/sfx/sfx-combat.ts';
import { STAT_CAP } from '../../../games/bastion3d/src/data/affixes.ts';
import { ATTACK_TYPES, SPELL_ATK } from '../../../games/bastion3d/src/data/damage.ts';
import { HERO, HERO_KINDS, HEROES } from '../../../games/bastion3d/src/data/hero.ts';
import { GLB_HEROES } from '../../../games/bastion3d/src/data/hero-glb.ts';
import { WALL_RITE } from '../../../games/bastion3d/src/data/hero-rites.ts';
import { SHIELD_RING } from '../../../games/bastion3d/src/data/shield-ring.ts';
import { FOCUS } from '../../../games/bastion3d/src/data/skill-sound.ts';
import { PERK_VAL, SKILL, SKILL_KEYS } from '../../../games/bastion3d/src/data/skills.ts';
import { WYRM_FLIGHT } from '../../../games/bastion3d/src/data/summon-fx.ts';
import { SUMMON_GROWTH } from '../../../games/bastion3d/src/data/summon-growth.ts';
import { HERO_VIEW } from '../../../games/bastion3d/src/data/view-units.ts';
import { ATTRS, HERO_ATTRS, PER_POINT, SKILL_MANA } from '../../../games/bastion3d/src/data/vitals.ts';
import { autoTip, skillBody, talentTip } from '../../../games/bastion3d/src/hud/skill-text.ts';
import { HERO_ANIM } from '../../../games/bastion3d/src/sim/anim-mode.ts';

const kinds = HERO_KINDS.map((key) => {
  const { unit, skills, talents, artifact } = HEROES[key];
  const { primary, base, gain } = HERO_ATTRS[key];
  const aura = skills.find((k) => ['aura', 'bloodlust', 'deathaura', 'mend'].includes(k));
  const choices = talents.map((t) => ({ ...t, picks: t.picks.map((v) => ({ ...v, tip: talentTip(v, aura) })) }));
  return {
    key,
    unit,
    skills,
    talents: choices,
    artifact,
    primary: ATTRS.indexOf(primary),
    base: ATTRS.map((k) => base[k]),
    gain: ATTRS.map((k) => gain[k]),
  };
});
const spells = SKILL_KEYS.map((key, i) => {
  const { name, learnAt, use, atkType, auto, ult, ...values } = SKILL[key];
  const unit = kinds[Math.floor(i / 5)].unit;
  if (kinds[Math.floor(i / 5)].skills[i % 5] !== key) throw Error('Skill key order drift');
  const ranks = learnAt.map((_, j) =>
    Object.fromEntries(Object.entries(values).map(([k, v]) => [k, Array.isArray(v) ? v[j] : v])),
  );
  const animation = GLB_HEROES[unit].casts[HERO_ANIM[key]];
  return {
    key,
    name,
    tip: skillBody(key),
    condition: autoTip(key),
    learnAt,
    use,
    passive: use === 'passive',
    point: use === 'point',
    ult: !!ult,
    attack: ATTACK_TYPES.indexOf(atkType ?? SPELL_ATK),
    auto: auto ?? {},
    mana: SKILL_MANA[key] ?? 0,
    ...HERO_VIEW.cast[key],
    animation,
    ranks,
    draw: FOCUS[key],
  };
});
export const heroRules = {
  audio: SFX_COMBAT,
  ...HERO,
  kinds,
  spells,
  perPoint: PER_POINT,
  perks: PERK_VAL,
  cap: STAT_CAP,
  summon: SUMMON_GROWTH,
  wall: WALL_RITE,
  flight: WYRM_FLIGHT,
  shield: SHIELD_RING,
  magic: ATTACK_TYPES.indexOf(SPELL_ATK),
};
