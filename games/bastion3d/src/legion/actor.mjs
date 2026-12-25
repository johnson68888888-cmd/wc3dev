// Horde combat • actor
import * as T from 'three/webgpu';
import { groundY } from '../world/heights.ts';
import { drawAftermath } from './aftermath.mjs';
import { drawAbyss, wyrmPosture } from './boss-ultimates.mjs';
import { oakDraw } from './contact.mjs';
import { drawDrill } from './drill.mjs';
import { drawEclipse } from './eclipse.mjs';
import { jailClip } from './execution.mjs';
import { battleAccent, clearAccent } from './front-posture.mjs';
import { cacheExecution } from './jail-detail.mjs';
import { jailFinal } from './jail-ult.mjs';
import { oakAura } from './oak-aura.mjs';
import { fx } from './oak-fx.mjs';
import { drawPrison, matriarchPull } from './silk-prison.mjs';
import { arena } from './stage.mjs';

// Pose a pooled skinned actor from the simulation clock. Props follow the animated grip.
const spot = new T.Vector3();
const size = new T.Vector3();
const spin = new T.Quaternion();
const clips = ['Idle', 'Walk', 'Attack', 'Cast', 'Death'];

function baseClips(data, mixer) {
  return clips.map((name) => {
    const clip = T.AnimationClip.findByName(data.animations, name);
    const act = mixer.clipAction(clip);
    act.setLoop(T.LoopOnce, 1);
    act.clampWhenFinished = true;
    return act;
  });
}
function createHostRig(a, data) {
  const root = data.scene;
  const mixer = new T.AnimationMixer(root);
  const acts = baseClips(data, mixer);
  if (a.id === 'F08') {
    const finish = mixer.clipAction(jailClip(acts[2].getClip(), acts[3].getClip(), a.height / root.userData.rigHeight));
    cacheExecution(root, finish.getClip(), a.height / root.userData.rigHeight);
    finish.setLoop(T.LoopOnce, 1);
    finish.clampWhenFinished = true;
    acts.push(finish);
  }
  root.position.set(a.x, groundY(a.x, a.z), a.z);
  root.rotation.y = -Math.PI / 2 + a.turn;
  root.scale.setScalar(a.height / root.userData.rigHeight);
  root.traverse((x) => {
    if (x.isMesh) {
      x.frustumCulled = false;
      x.castShadow = x.receiveShadow = true;
    }
  });
  arena.add(root);
  const obj = {
    root,
    id: a.id,
    tris: root.getObjectByProperty('isMesh', true).geometry.index.count / 3,
    dur: acts.map((k) => k.getClip().duration),
    fx: null,
    weapon: null,
    sample(index, t, drill, act) {
      if (obj.own) putBack(obj);
      clearAccent(obj);
      const prisonTime = drill?.cast.silk ? drill.time : null;

      resetPose(obj);
      const k = acts[index];
      root.rotation.y = a.turn - Math.PI / 2;
      root.scale.setScalar(a.height / root.userData.rigHeight);
      root.position.set(a.x, a.drop, a.z);
      const blend = blendClip(k, obj, acts, index, t);
      k.enabled = true;
      k.paused = true;
      k.time = t;
      k.setEffectiveWeight(blend);
      mixer.update(0);
      if (index === 3 && drill?.cast.wyrm) wyrmPosture(obj, drill.time - drill.cast.start);
      if (prisonTime !== null) matriarchPull(obj, prisonTime);
      battleAccent(obj, index, t / obj.dur[index]);
      if (a.from) carryOver(obj, a.from, a.carry);
      root.updateMatrixWorld(true);

      drawCast(prisonTime, a, root, drill, obj, index, t, act);
    },
  };
  return obj;
}

export { createHostRig };

function resetPose(obj) {
  if (obj.armTwist) {
    for (const [bone, rot] of obj.armTwist) bone.quaternion.copy(rot);
    obj.armTwist = null;
  }
  if (obj.postured) {
    for (const [bone, rot] of obj.neckPose) bone.quaternion.copy(rot);
    obj.postured = false;
  }
}

/** The first moments after an entrance: `k` of the pose the performer on the stage ended in. */
function carryOver(obj, from, k) {
  const { bones } = obj.root.getObjectByProperty('isSkinnedMesh', true).skeleton;
  const hip = bones.find((b) => !b.parent.isBone);
  obj.own = { bones, hip, turns: bones.map((b) => b.quaternion.clone()), place: hip.position.clone() };
  for (const [i, b] of bones.entries()) b.quaternion.slerp(from.turns[i], k);
  obj.root.updateMatrixWorld(true);
  hip.position.lerp(hip.parent.worldToLocal(from.at.clone()), k);
  if (from.held) fetchWeapon(obj, from.held, k);
}
/** A weapon left standing flies to the hand. */
function fetchWeapon(obj, held, k) {
  const handle = obj.root.getObjectByName('Handle');
  const place = handle.position.clone();
  const turn = handle.quaternion.clone();
  obj.own.weapon = { handle, place, turn };
  handle.parent.updateWorldMatrix(true, false);
  held.clone().premultiply(handle.parent.matrixWorld.clone().invert()).decompose(spot, spin, size);
  handle.position.lerp(spot, k);
  handle.quaternion.slerp(spin, k);
}
/** The mixer only writes what changed since it last did: give it back its own pose first. */
function putBack(obj) {
  const { bones, hip, turns, place, weapon } = obj.own;
  if (weapon) {
    weapon.handle.position.copy(weapon.place);
    weapon.handle.quaternion.copy(weapon.turn);
  }
  for (const [i, b] of bones.entries()) b.quaternion.copy(turns[i]);
  hip.position.copy(place);
  obj.own = null;
}

function blendClip(k, obj, acts, index, t) {
  if (k !== obj.last) {
    if (obj.fade) obj.fade.stop();
    const previous = obj.last;
    obj.fade = previous && previous !== acts[4] && index !== 4 && t < 0.05 ? previous : null;
    if (previous && !obj.fade) previous.stop();
    k.reset().play();
    obj.last = k;
  }
  let blend = 1;
  if (obj.fade) {
    const u = Math.min(t / 0.158, 1);
    blend = u * u * (3 - 2 * u);
    if (u === 1) {
      obj.fade.stop();
      obj.fade = null;
    } else obj.fade.setEffectiveWeight(1 - blend);
  }
  return blend;
}

function drawCast(prisonTime, a, root, drill, obj, index, t, act) {
  if (fx?.group.visible) {
    if (prisonTime !== null) drawPrison(a, root, prisonTime, drill);
    if (drill?.cast.eclipse) drawEclipse(a, obj, drill.time - drill.cast.start);
    if (drill?.cast.wyrm) drawAbyss(a, root, drill.time - drill.cast.start, drill);
    if (drill) drawDrill(a, root, index, t / obj.dur[index], obj.dur[index], drill);
    else if (index === 5) jailFinal(a, root, t, null);
    else if (index) oakDraw(a, root, index, t / obj.dur[index], obj.dur[index], index === 1, act);
    if (act?.after.length) drawAftermath(act.after, act.now);
    oakAura(a, root, index, t / obj.dur[index], obj.dur[index]);
  }
}
