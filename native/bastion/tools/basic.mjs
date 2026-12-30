// The short hero clips shared by the match and the lab. Their skill-specific cloth is built separately.
import { readFileSync as read } from 'node:fs';
import * as T from 'three';
import { geom, getModel, sample } from '../../../experiments/godot-siege/baker.mjs';
import { aim, flexBow } from './bow.mjs';
import { dressedMotion } from './carry.mjs';
import { clear } from './clearance.mjs';
import { inRow, poised } from './poise.mjs';
import { restPose } from './rest.mjs';
import { skin } from './skins.mjs';
import { swing } from './swings.mjs';
import { drape, train } from './trains.mjs';
import { dressed, troop } from './wardrobe.mjs';

const rigs = new Map(JSON.parse(read('native/bastion/data/bake/rigs.json')).map((r) => [r.name, r]));
function bake(key, part, ix, m) {
  const clips = ['Walk', 'Attack', 'Die', 'Idle', ...(m.casts ?? [])];
  const pose = key === 'ranger-bow' ? flexBow(m, part) : (cb) => cb;
  const play = (cb, bare) => {
    const paint = bare ? cb : clear(m.owner, m, cb);
    if (m.rest) dressedMotion(m, paint, clips);
    else sample(m, clips, 20, paint);
  };
  const show = poised(m, inRow(clips, 20), play);
  swing(m, key, part, ix, clips.length * 20, (cb) => show(drape(m, pose(cb))));
}
export async function mount(m, spec, prop) {
  const item = await getModel(`models/${prop}`);
  const up = new T.Vector3(...spec.up).normalize();
  const front = new T.Vector3(...spec.front).normalize();
  const right = up.clone().cross(front).normalize();
  front.crossVectors(right, up).normalize();
  const grip = new T.Group();
  grip.position.set(...spec.pos);
  grip.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right, up, front));
  grip.scale.setScalar(spec.scale);
  grip.add(item.scene);
  m.scene.getObjectByName(spec.bone).add(grip);
  return item.parts[0];
}
async function equip(m, spec, prop, dst) {
  const part = await mount(m, spec, prop);
  bake(prop, part, null, m);
  skin(`models/${prop}`, prop, dst);
  geom[prop].glow = spec.glow;
}
function casts(m, hero, rules, key) {
  const spells = hero.skills
    .map((id) => rules.champion.spells.find((row) => row.key === id))
    .filter((s) => s.animation);
  m.casts = [...new Set(spells.map((s) => s.animation.clip))];
  for (const { animation: a } of spells) {
    const length = m.animations.find((c) => c.name === a.clip).duration;
    if (a.base !== 80 + 20 * m.casts.indexOf(a.clip) || Math.abs(length - a.length) > 0.00001)
      throw Error(`Stale timing for ${key} ${a.clip}`);
  }
}

export async function basic(keys, troops, rules, dst) {
  for (const key of keys) {
    if (dressed.includes(key)) {
      await troop(key, dst);
      continue;
    }
    const u = troops.get(key);
    const m = await getModel(`models/${key}`);
    m.owner = key;
    if (key === 'ranger') aim(m);
    const actor = m.parts[0];
    m.train = train(key, actor);
    m.rest = restPose(key, actor, actor.geometry.attributes.position.count);
    const hero = u.hero;
    if (hero) casts(m, hero, rules, key);
    for (const [k, prop] of u.gear.entries()) await equip(m, rigs.get(key).props[k], prop, dst);
    bake(key, m.parts[0], null, m);

    skin(`models/${key}`, key, dst);
    if (hero || u.glow) geom[key].glow = hero ? rigs.get(key).bodyGlow : u.glow;
  }
}
