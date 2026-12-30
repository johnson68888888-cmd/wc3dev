// Reconcile the rig masks at the joints before sampling the native bone palettes.

import * as T from 'three';
import { bow, whiskers } from './articulation.mjs';
import { couch, fist, glove, pole, wield } from './clasp.mjs';
import { forms, shapes } from './forms.mjs';
import { smooth } from './skeleton.mjs';
import { blend, cloth, finish, reach, trim } from './surface.mjs';

const people = {
  ossuary: [0.702, 0.23, 0.49, 0.057, 0.634, 0.538],
  rider: [0.624, 0.21, 0.46, 0.066, 0.617, 0.505],
  vajra: [0.661, 0.25, 0.46, 0.078, 0.596, 0.511],
};

function sleeves(key, { points, ids }) {
  const [cut, x, y, z, elbow, wrist] = people[key];
  for (const s of [-1, 1]) {
    const arm = [ids['Arm' + s], ids['Elbow' + s], ids['Grip' + s]];
    reach(
      points,
      [s * x, y, z],
      (p) => p.y < cut,
      0.117,
      (p, mix) => {
        const upper = smooth(elbow - 0.041, elbow + 0.033, p.y);
        const fore = smooth(wrist - 0.03, wrist + 0.018, p.y);
        blend(p, arm, [upper, (1 - upper) * fore, (1 - upper) * (1 - fore)], mix);
      },
    );
  }
}

const stride = {
  charger: [0.243, 0.139, 0.15],
  panther: [0.213, 0.144, 0.141],
  tiger: [0.146, 0.165, 0.128],
  rhino: [0.122, 0.127, 0.14],
  elephant: [0.111, 0.118, 0.117],
  fox: [0.205, 0.12, 0.159],
};

function legs(key, { points, ids }) {
  const [cut, width, hock] = stride[key];
  const [, , , hip, heel, , , feet] = shapes[key];
  for (const p of points) {
    for (let i = ids['Haunch-1']; i < ids.Head; i++) {
      p.w[ids.Base] += p.w[i];
      p.w[i] = 0;
    }
  }
  for (const [i, z] of feet.entries()) {
    const s = i % 2 === 0 ? -1 : 1;
    const joint = (i < 2 ? 'Haunch' : 'Shoulder') + s;
    const bones = [ids[joint], ids[joint + 'Knee'], ids[joint + 'Paw']];
    reach(
      points,
      [s * hip, 0.031, z],
      (p) => p.y < cut,
      width,
      (p, mix) => {
        const leg = smooth(hock - 0.039, hock + 0.039, p.y);
        const paw = smooth(heel + 0.039, heel - 0.039, p.y);
        blend(p, bones, [leg, (1 - leg) * (1 - paw), (1 - leg) * paw], mix);
      },
    );
  }
}

function tail(key, { points, ids }) {
  for (const p of points) {
    if (key === 'charger' && p.z < -0.275) {
      const tip = smooth(-0.34, -0.475, p.z);
      const low = smooth(0.368, 0.254, p.y);
      const swish = smooth(-0.296, -0.346, p.z);
      if (p.w[ids.Base] > 0.99 || p.w[ids.Brush] + p.w[ids.Tail] > 0.01)
        blend(p, [ids.Tail, ids.Brush], [1 - tip, tip], Math.max(swish, low * smooth(-0.275, -0.302, p.z)));
    }
  }
}

function rudder(key, { points, ids }) {
  const cuts = { swallow: [-0.086, -0.015, -0.175], crane: [-0.103, -0.11, -0.27], kun: [-0.128, -0.08, -0.282] };
  const [cut, start, end] = cuts[key];
  const tips =
    key === 'swallow'
      ? [
          [0.098, 0.01, -0.292],
          [-0.235, 0.015, -0.261],
        ]
      : [[0, 0.096, -0.221]];
  for (const pin of tips)
    reach(
      points,
      pin,
      (p) => p.z < cut,
      0.072,
      (p, mix) => {
        const w = smooth(start + 0.023, start - 0.073, p.z);
        const f = smooth(start - 0.048, end, p.z);
        blend(p, [ids.Base, ids.Rudder, ids.Fluke], [1 - w, w * (1 - f), w * f], mix);
      },
    );
}

// The four disconnected, paper-thin scraps of the original stand sit below both feet.
// Remove those faces and their vertices before the sole pass and the far reduction.
function stand(mesh) {
  const position = mesh.attributes.position;
  trim(mesh, (i) => position.getY(i) < 0.006);
}

function plates(part) {
  const { bones, boneInverses } = part.skeleton;
  const added = [];
  const refs = [];
  for (const s of [-1, 1]) {
    const arm = bones.find((v) => v.name === 'Arm' + s);
    for (const [kind, share] of [
      ['Cap', 0.218],
      ['Seam', 0.641],
    ]) {
      const plate = arm.clone(false);
      plate.name = kind + s;
      arm.parent.add(plate);
      added.push(plate);
      refs.push({ plate, arm, share, inv: boneInverses[bones.indexOf(arm)] });
    }
  }
  part.skeleton = new T.Skeleton([...bones, ...added], [...boneInverses, ...refs.map((r) => r.inv)]);
  return () => {
    for (const { plate, arm, share } of refs) {
      plate.quaternion.identity().slerp(arm.quaternion, share);
      const high = 1 - arm.quaternion.w * arm.quaternion.w;
      plate.position.copy(arm.position);
      plate.position.y += high * (share < 0.3 ? 0.034 : 0.011);
    }
  };
}

function crowns({ points, ids }) {
  for (const p of points) {
    if (p.y < 0.635) continue;
    const c = smooth(0.079, 0.14, Math.abs(p.x)) * smooth(0.644, 0.756, p.y);
    const n = smooth(0.785, 0.842, p.y) * (1 - smooth(0.061, 0.11, Math.abs(p.x)));
    const s = p.x < 0 ? -1 : 1;
    blend(p, [ids.Chest, ids.Crown, ids['Cap' + s]], [(1 - c) * (1 - n), (1 - c) * n, c], 1);
  }
}

function pauldron({ points, ids }) {
  for (const s of [-1, 1]) {
    const arm = ids['Arm' + s];
    reach(
      points,
      [s * 0.23, 0.49, 0.057],
      (p) => p.y < 0.685,
      0.143,
      (p, mix) => {
        const high = smooth(0.638, 0.771, p.y);
        const low = smooth(0.593, 0.667, p.y);
        const hand = smooth(0.508, 0.556, p.y);
        const elbow = (1 - low) * hand;
        blend(
          p,
          [ids['Grip' + s], ids['Elbow' + s], arm, ids['Seam' + s]],
          [1 - hand, elbow, low * (1 - high), low * high],
          mix,
        );
      },
    );
  }
}

export function fitRig(key, part) {
  if (key === 'lance') pole(part);
  if (key === 'bolt') part.geometry.scale(0.528, 1, 0.927);
  if (!part.skeleton) return;
  const family = forms[key]?.[1];
  if (key === 'siegebow') {
    const net = cloth(part);
    bow(part.geometry, net);
    finish(part, net, 0);
    return;
  }
  if (!['man', 'beast', 'bird', 'dragon'].includes(family)) return;
  if (key === 'ossuary') stand(part.geometry);
  const adjust = key === 'ossuary' ? plates(part) : null;
  const net = cloth(part);
  shapeWeights(key, family, net);
  finish(part, net, family === 'bird' ? 7 : 12);
  return attachments(key, part, net, adjust);
}

function shapeWeights(key, family, net) {
  if (key === 'ossuary') {
    crowns(net);
    pauldron(net);
  } else if (family === 'man') sleeves(key, net);
  if (family === 'beast') {
    legs(key, net);
    tail(key, net);
  }
  if (family === 'bird') rudder(key, net);
  if (key === 'dragon') whiskers(net);
}

function attachments(key, part, net, adjust) {
  if (key === 'ossuary') {
    fist(part, net);
    const move = wield(part);
    return (clip, t) => {
      adjust();
      move(clip, t);
    };
  }
  if (key === 'charger') {
    // Bend the neck to the inside as the lance comes across the right side of the face.
    const head = part.skeleton.bones.find((b) => b.name === 'Head');
    return (act, t) => {
      if (act === 'Attack') head.rotateY(-0.274 * smooth(0.12, 0.469, t) * (1 - smooth(0.596, 0.89, t)));
    };
  }
  if (key === 'rider') {
    glove(part, net);
    return couch(part);
  }
  return adjust;
}
