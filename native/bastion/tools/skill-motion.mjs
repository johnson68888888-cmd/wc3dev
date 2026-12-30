// Bake lab-only throws and sprints on the existing actor's skeleton, alongside the army's regular atlas.
// Coordinates below are metres, Y up, Z forward. The hand socket is shared with the equipped sword.
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import { MathUtils, Quaternion, Vector3 } from 'three';
import { destination, emit, geom, getModel, sample } from '../../../experiments/godot-siege/baker.mjs';
import { signals } from './companions/hands.mjs';
import { actions } from './skill-actions.mjs';
import { coat } from './skill-cloth.mjs';
import { forms } from './skill-forms.mjs';
import { gestures } from './skill-gestures.mjs';
import { settle } from './skill-settle.mjs';

const out = 'native/bastion/out/data/';
const { casts, feet, run, release, jump, air } = JSON.parse(read('native/bastion/client/skills/casts.json'));
destination(out);
const model = await getModel('models/blademaster');
const spec = JSON.parse(read('native/bastion/data/bake/rigs.json')).find((r) => r.name === 'blademaster').props[0];
const v = (...args) => new Vector3(...args);
const x = v(1, 0, 0);
const y = v(0, 1, 0);
const side = { l: 1, r: -1 };
const { smoothstep: ease, lerp } = MathUtils;
const to = (axis, angle) => new Quaternion().setFromAxisAngle(axis, angle);
const turn = (pitch, yaw = 0) => to(y, yaw).multiply(to(x, pitch));
const rig = model.parts[0].skeleton.bones;
const bone = (name) => model.scene.getObjectByName(name);
const here = (name) => bone(name).getWorldPosition(v());
const rotation = (name) => bone(name).getWorldQuaternion(new Quaternion());
const reference = rig.map((b) => ({ b, p: b.position.clone(), q: b.quaternion.clone() }));
const bind = Object.fromEntries(rig.map((b) => [b.name, rotation(b.name)]));
const origin = here('pelvis');
const garment = coat(model.parts[0], bone('pelvis'));
function setWorld(name, q) {
  const b = bone(name);
  b.quaternion.copy(b.parent.getWorldQuaternion(new Quaternion()).invert().multiply(q));
  b.updateWorldMatrix(false, true);
}
function rotate(name, by) {
  setWorld(name, by.multiply(rotation(name)));
}
function aim(name, child, target) {
  const p = here(name);
  const dir = here(child).sub(p).normalize();
  rotate(name, new Quaternion().setFromUnitVectors(dir, target.clone().sub(p).normalize()));
}
// Solve the elbow or knee in the bend plane. Keep both bone lengths even near full extension.
function reach(a, b, c, target, pole) {
  const p = here(a);
  const upper = p.distanceTo(here(b));
  const lower = here(b).distanceTo(here(c));
  const d = target.clone().sub(p);
  const dist = MathUtils.clamp(d.length(), Math.abs(upper - lower) + 0.01, upper + lower - 0.002);
  d.normalize();
  const along = (dist * dist + upper * upper - lower * lower) / (2 * dist);
  pole.addScaledVector(d, -d.dot(pole)).normalize();
  const joint = p
    .clone()
    .addScaledVector(d, along)
    .addScaledVector(pole, Math.sqrt(upper ** 2 - along ** 2));
  aim(a, b, joint);
  aim(b, c, p.addScaledVector(d, dist));
}
function stance(height, lean, twist, stride = 0, forward = 0) {
  for (const { b, p, q } of reference) {
    b.position.copy(p);
    b.quaternion.copy(q);
  }
  const root = bone('pelvis');
  root.position.copy(root.parent.worldToLocal(v(0, height, origin.z + forward)));
  model.scene.updateMatrixWorld(true);
  rotate('pelvis', turn(lean * 0.37, stride));
  rotate('mixamorigSpine', turn(lean * 0.36, (twist - stride) * 0.48));
  rotate('spine', turn(lean * 0.27, (twist - stride) * 0.52));
  setWorld('head', turn(lean * 0.38, twist * 0.19).multiply(bind.head));
}
function arm(s, wrist, pitch, yaw, back = -1) {
  const hand = `hand_${s}`;
  reach(`upperarm_${s}`, `forearm_${s}`, hand, wrist, v(side[s] * 0.46, -0.77, back));
  setWorld(hand, turn(pitch, yaw).multiply(bind[hand]));
}
// Place the grip socket at the shaft, allowing for the distance between the wrist and the closed fingers.
function grasp(s, at, pitch, yaw) {
  const name = `hand_${s}`;
  const palm = v(-side[s] * spec.pos[0], spec.pos[1], spec.pos[2]);
  arm(s, at, pitch, yaw);
  const off = bone(name).localToWorld(palm).sub(here(name));
  arm(s, at.clone().sub(off), pitch, yaw);
}
function leg(s, offset, roll) {
  const foot = `foot_${s}`;
  reach(`thigh_${s}`, `shin_${s}`, foot, offset, v(side[s] * 0.1, 0, 1));
  setWorld(foot, turn(roll, -side[s] * 0.18).multiply(bind[foot]));
}
function trident(t) {
  const load = ease(t, -1.14, -1) - ease(t, -1, -0.87);
  const wind = ease(t, -1.04, -0.69) - ease(t, release - 0.09, release + 0.16);
  const cross = ease(t, release - 0.21, release + 0.019) - ease(t, -0.24, 0.54);
  const air = ease(t, -1, -0.77) - ease(t, -0.19, 0.18);
  const land = ease(t, 0.07, 0.27) - ease(t, 0.27, 0.8);
  const reachUp = ease(t, -1.14, -0.77) - ease(t, release, -0.18);
  const cast = ease(t, release - 0.2, release + 0.017);
  const relax = ease(t, release + 0.07, 0.6);
  const rest = ease(t, 0.39, 1.18);
  const breath = Math.sin((t - 0.51) * 3.72) * rest;
  stance(
    0.945 - 0.184 * load - 0.223 * land + 0.012 * breath,
    0.19 + 0.31 * (load + land) - 0.49 * wind + 0.24 * cross - 0.094 * rest - 0.027 * breath,
    -0.21 - 0.93 * wind + 1.21 * cross + 0.088 * rest + 0.029 * breath,
    -0.13 - 0.21 * wind + 0.39 * cross,
    0.07 * cross,
  );
  leg('l', v(0.21, 0.184 + air * 0.5, 0.33 + 0.07 * air), air * 0.59);
  leg('r', v(-0.24, 0.182 + 0.37 * air + 0.052 * land, -0.19 - 0.24 * air), air * 1.36 + 0.22 * land);
  const right = v(-0.41, 1.25 - load * 0.27 - 0.28 * land, 0.23);
  right.lerp(v(-0.33, 2.18, -0.32), reachUp);
  right.lerp(v(-0.273, 1.946 - 0.788 * ease(t, release, release + 0.18), 0.646), cast);
  right.lerp(v(-0.39, 1.01 - 0.11 * rest + 0.021 * breath, 0.28 - 0.09 * rest), relax);
  arm('r', right, -0.91 + 0.7 * reachUp + 0.36 * cast - 0.13 * relax, 0.08, -0.62);
  const left = v(0.31, 1.1 - load * 0.24 - land * 0.32, 0.43);
  left.lerp(v(0.17, 1.5, 0.79), wind).lerp(v(0.36, 1.17, -0.28), cross);
  left.lerp(v(0.397, 0.94 + 0.024 * breath, 0.21 + 0.047 * breath), rest);
  arm('l', left, -0.87 * wind + 0.59 * cross, 0, -0.6);
  garment.pose(t, air * 0.351, cross * 0.21);
}
function runningLeg(s, { phase, moving, stretch, airborne }) {
  const sign = side[s];
  const u = MathUtils.euclideanModulo(phase + (s === 'r' ? 0 : 0.5), 1);
  const toe = ease(u, 0.155, 0.38);
  const recover = ease(u, 0.51, 0.97);
  const behind = ease(u, 0.16, 0.48) - recover;
  const foot = v(
    sign * 0.18,
    0.183 + 0.072 * toe + 0.32 * behind - 0.072 * recover,
    0.38 - 3.18 * Math.min(u, 0.307) + 1.1 * ease(u, 0.37, 0.86) - 0.1237 * ease(u, 0.89, 1),
  );
  const at = v(sign * 0.25, 0.184, 0.035 + 0.18 * sign).lerp(foot, moving);
  const lead = v(-0.18, 0.49 + 0.057 * stretch, 0.521 + 0.391 * stretch);
  const rear = v(0.19, 0.343 + 0.037 * stretch, -0.64 - 0.136 * stretch);
  at.lerp(s === 'r' ? lead : rear, airborne);
  leg(s, at, moving * lerp(0.33 * (toe - recover) + 0.93 * behind, s === 'r' ? 0.14 - 0.31 * stretch : 1.28, airborne));
}
function sprint(t) {
  const phase = (t - (t < jump + air / 2 ? feet[0] : feet[4])) / (2 * (feet[1] - feet[0]));
  const stride = Math.cos((phase - 0.07) * Math.PI * 2);
  const launch = ease(t, jump - 0.071, jump + 0.104);
  const landing = ease(t, jump + air - 0.187, jump + air);
  const airborne = launch - landing;
  const stretch = ease(t, jump + 0.035, jump + 0.29) - ease(t, jump + 0.38, jump + air - 0.03);
  const moving = ease(t, -0.17, 0.15) - ease(t, 2.21, 2.59);
  const spring = ease(t, -0.21, -0.04) - ease(t, -0.04, 0.12);
  const settle = ease(t, 1.59, 1.7) - ease(t, 1.7, 1.84) + ease(t, run - 0.14, run) - ease(t, run, run + 0.34);
  const settled = ease(t, run + 0.18, run + 0.71);
  const breath = Math.sin((t - run) * 4.4) * settled;
  const step = -lerp(stride, 0.92, airborne);
  const drop = moving * lerp(0.074 + 0.048 * Math.cos((phase - 0.1) * Math.PI * 4), 0.063, airborne);
  stance(
    0.94 - drop - 0.088 * settle - 0.129 * spring + 0.016 * breath,
    0.11 + moving * 0.36 + spring * 0.37 + 0.23 * settle - airborne * 0.133 - 0.026 * breath,
    moving * step * 0.38,
    -moving * step * 0.253,
  );
  const strideState = { phase, moving, stretch, airborne };
  for (const s of ['l', 'r']) {
    const sign = side[s];
    runningLeg(s, strideState);
    const drive = sign * step;
    const hand = v(
      sign * 0.35,
      1.04 - spring * 0.17 - 0.09 * settled + 0.012 * breath,
      0.32 - 0.129 * settled + 0.037 * breath * sign,
    );
    hand.lerp(v(sign * (0.295 + 0.11 * drive), 1.28 - 0.23 * drive - drop, 0.25 - 0.31 * drive), moving);
    hand.lerp(s === 'l' ? v(0.231, 1.38, 0.732) : v(-0.413, 0.921, -0.323), airborne);
    arm(s, hand, moving * (0.47 * drive - 0.92), -0.31 * sign);
  }
  garment.pose(t, moving, airborne);
}
function pointBlade(direction) {
  const axis = v(...spec.up)
    .normalize()
    .applyQuaternion(rotation(spec.bone));
  rotate(spec.bone, new Quaternion().setFromUnitVectors(axis, direction));
}
const moves = {
  tide: [trident, -casts.tide.hit, 0.96, 72],
  recover: [trident, 0.96, casts.tide.life - casts.tide.hit, 24],
  run: [sprint, -casts.dash.hit, casts.dash.life - casts.dash.hit, 125],
  ...forms(casts, { stance, arm, leg, garment }),
  ...gestures(casts, { stance, arm, leg, garment, pointBlade }),
  ...signals(casts, { stance, arm, leg, garment }),
};
const snap = (p) => p.toArray().map((f) => +f.toFixed(5));
const table = { settle: await settle(casts.current, spec, model, { bone, reach, rotation, setWorld }) };
// Keep the last calibrated lower pose of the blade. Transport the whole prop by its grip, without a second atlas.
const referenceHand = rotation(spec.bone).invert();
const pivot = snap(bone(spec.bone).localToWorld(v(...spec.pos)));
function record(name, tracks, info) {
  const count = Object.values(tracks).reduce((a, r) => a + r[3], 0);
  const sockets = [];
  const palms = [];
  const cuts = [];
  emit(name, model.parts[0], null, count, (bake) => {
    for (const [key, [pose, start, end, n]] of Object.entries(tracks)) {
      info[key] = { start, end, frames: n, offset: sockets.length };
      for (let i = 0; i < n; i++) {
        pose(lerp(start, end, i / (n - 1)));
        const grip = bone(spec.bone).localToWorld(v(...spec.pos));
        if (key.startsWith('rift') || key === 'mirage' || key === 'riposte')
          cuts.push(snap(rotation(spec.bone).multiply(referenceHand)));
        bake(sockets.length);
        sockets.push(snap(grip));
        palms.push(snap(bone('hand_l').localToWorld(v(-spec.pos[0], spec.pos[1], spec.pos[2]))));
      }
    }
  });
  if (count * geom[name].rows > 16384) throw Error(`Split the motion atlas for ${name}`);
  garment.finish(`${out}${name}.vat`, geom[name]);
  return { ...geom[name], sockets, palms, pivot, cuts, table: info };
}
const clips = record('skill-moves', moves, table);
const archer = await getModel('models/ranger');
const draw = [];
sample(archer, ['Attack'], 20, () => {
  const finger = archer.scene.getObjectByName('hand_r').localToWorld(v(0, 0.07, 0));
  const handle = archer.scene.getObjectByName('hand_l').localToWorld(v(0.01, 0.08, 0.015));
  draw.push([snap(finger), snap(handle)]);
});
write(`${out}skill-moves.json`, JSON.stringify({ ...clips, draw }));
const arts = actions(casts, { stance, arm, leg, garment, pointBlade, sprint, grasp });
const scene = record('skill-arts', arts, {});
write(`${out}skill-arts.json`, JSON.stringify(scene));
