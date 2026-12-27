// Bake the isolated stress fixture with the shared Godot mesh converter.
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { emit, forms, geom, getModel, sample, texture } from './baker.mjs';

const src = 'games/bastion3d/src/assets/';
const dst = 'shots/duel/data/';
const world = JSON.parse(read(`${dst}scenario.json`));
const tmp = new T.Vector3();
const rot = new T.Quaternion();
const sc = new T.Vector3();
for (const id of ['walker-a', 'walker-b', 'runner', 'fatty', 'guardsman', 'hammer-guard', 'ranger-unit', 'sniper']) {
  const hammer = id === 'hammer-guard';
  const m = await getModel((hammer ? 'canyon/' : 'models/') + id);
  const bake = (cb) => sample(m, ['Walk', 'Attack', 'Die', 'Idle'], 20, cb);
  emit(id, m.parts[0], forms.get(`${id}-horizon`), 80, bake);
  emit(`${id}-mid`, m.parts[0], forms.get(`${id}-mass`), 80, bake);
  if (forms.has(`${id}-shadow`)) emit(`${id}-shade`, m.parts[0], forms.get(`${id}-shadow`), 80, bake);
  texture(
    `units/${id}/${hammer ? 'color-1.jpeg' : id === 'walker-a' ? 'BaseColor-1.webp' : 'BaseColor-0.webp'}`,
    id,
    512,
  );
  if (hammer) {
    emit('hammer', m.parts[1], forms.get(`${id}-hand`), 80, bake);
    emit('hammer-mid', m.parts[1], forms.get(`${id}-prop`), 80, bake);
    texture(`units/${id}/color-6.png`, 'hammer', 256);
  }
}
for (const [j, { id, clip, seconds }] of world.casts.entries()) {
  const m = await getModel(`calamity/${id}`);
  const n = 121;
  const bake = (cb) => {
    const mixer = new T.AnimationMixer(m.scene);
    let last;
    let action;
    for (let t = 0; t < n; t++) {
      const pose = world.poses[t][j];
      const move = pose[3];
      const animation = m.animations.find((a) => a.name === move) || m.animations.find((a) => a.name === 'Idle');
      if (last !== move) {
        if (action) action.stop();
        last = move;
        action = mixer.clipAction(animation);
        action.clampWhenFinished = true;
        action.setLoop(T.LoopOnce, 1);
        action.reset().play();
      }
      action.time =
        move === clip ? Math.min(0.999999, pose[4] / seconds) * animation.duration : pose[4] % animation.duration;
      mixer.update(0);
      m.scene.updateMatrixWorld(true);
      cb(t);
    }
  };
  emit(id, m.parts[0], read(`${src}calamity/${id}.lod`), n, bake);
  texture(`calamity/${id}/baseColor.jpeg`, id, 1024);
  if (id !== 'N01' && id !== 'V12') continue;
  const prop = id === 'N01' ? 'W03' : 'W14';
  const g = await getModel(`calamity/${prop}`);
  const socket = m.scene.getObjectByName(id === 'N01' ? 'Blade' : 'Held');
  const pose = new T.Matrix4();
  emit(prop, g.parts[0], read(`${src}calamity/${prop}.lod`), n, (cb) =>
    bake((frame) => {
      socket.matrixWorld.decompose(tmp, rot, sc);
      pose.compose(tmp, rot, sc.setScalar(1)).multiply(g.parts[0].matrixWorld);
      cb(frame, pose);
    }),
  );
  texture(`calamity/${prop}/baseColor.jpeg`, prop, 512);
}

const cc = await getModel('buildings/cc');
emit('cc', cc.parts[0], null, 0);
texture('buildings/cc/BaseColor-0.webp', 'cc', 1024);
texture('ground/graveSod/BaseColor-0.webp', 'graveSod', 512);

import { finger } from './attachment.mjs';

const hand = (await getModel('calamity/K24')).parts[0];
for (let j = 0; j < 4; j++) emit(`bone${j}`, finger(hand, j), null, 0);
for (const file of [
  'calamity/props/thornSpire',
  'calamity/props/ramSpike',
  'calamity/props/boneSlug',

  'ground/basalt',
  'ground/schist',
  'ground/iceSpire',
]) {
  const key = file.split('/').at(-1);
  const prop = await getModel(file);
  emit(key, prop.parts[0], null, 0);
  texture(`${file}/BaseColor-0.webp`, key, 256);
}
write(`${dst}geometry.json`, JSON.stringify(geom));
