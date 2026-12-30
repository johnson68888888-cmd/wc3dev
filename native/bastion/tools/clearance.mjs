// The grip and the glove move together. A row is a pose, a world axis times the turn in radians,
// then the wrist displacement in model metres. The offsets were fitted to the swept weapon surfaces.
// Solve the elbow on its old side of the arm, with the authored bone lengths, before reading any sockets.
import { readFileSync as read } from 'node:fs';
import * as T from 'three';
import { spin } from './blade.mjs';
import { gripTurns } from './brace.mjs';
import { grasp, supportWeight } from './grasp.mjs';
import { twist, world } from './legs.mjs';
import { fitted, place, separate, turned } from './limbs.mjs';
import { locks } from './locks.mjs';
import { elbow } from './ram-motion.mjs';
import { atRest } from './rest.mjs';
import { shroud } from './shroud.mjs';
import { maul, shoulders } from './tide-motion.mjs';

const billow = JSON.parse(read('native/bastion/data/bake/banner.json'));
const keys = JSON.parse(read('native/bastion/data/bake/clearance.json'));
const v = (...a) => new T.Vector3(...a);
const q = () => new T.Quaternion();
const aim = (a, b) => q().setFromUnitVectors(a.normalize(), b.normalize());
const delta = (a, b) => b.clone().sub(a);

function joint([arm, fore, hand], dx) {
  const [a, b, c] = [arm, fore, hand].map(world);
  if (dx.lengthSq() < 1e-10) return { a, b, c, bent: b, wrist: c };
  const upper = a.distanceTo(b);
  const lower = b.distanceTo(c);
  const target = c.clone().add(dx);
  const length = T.MathUtils.clamp(a.distanceTo(target), Math.abs(upper - lower) + 0.0001, upper + lower - 0.0001);
  const wrist = a.clone().add(delta(a, target).setLength(length));
  const pole = delta(a, b).applyQuaternion(aim(delta(a, c), delta(a, wrist)));
  const bent = elbow(a, wrist, pole, upper, lower);
  return { a, b, c, bent, wrist };
}

function reach(chain, move, spin, sibling) {
  const [arm, fore, hand] = chain;
  const { a, b, c, bent, wrist } = move;
  const [upper, lower, palm] = chain.slice(0, 3).map(turned);
  place(arm, aim(delta(a, b), delta(a, bent)).multiply(upper));
  place(fore, aim(delta(b, c), delta(bent, wrist)).multiply(lower), sibling && bent);
  place(hand, spin.clone().multiply(palm), sibling && wrist);
}

// With two hands on a haft, retain both original contacts. The second hand slides down the
// scythe before closing. Its distance off the long axis distinguishes a free gesture from a grip.
function brace(primary, support, first, turn) {
  const [, , hand, weapon] = primary;
  const hold = supportWeight(weapon, hand, support);
  if (!hold) return first;
  const palm = world(support[2]);
  const rotated = delta(first.c, palm).applyQuaternion(turn);
  const spin = q().slerp(turn, hold);
  let main = first;
  let other;
  // Both elbows have finite reach. Correct the hilt as a whole when the support arm is straight.
  for (let i = 0; i < 24; i++) {
    const dx = rotated.clone().add(main.wrist).sub(palm).multiplyScalar(hold);
    other = joint(support, dx);
    const miss = other.wrist.clone().sub(palm).sub(dx);
    if (miss.lengthSq() < 1e-9 || i === 23) break;
    main = joint(primary, delta(main.c, main.wrist).add(miss));
  }
  reach(support, other, spin, true);
  return main;
}

function pose(chain, angles, other, offset = 1) {
  const held = chain[3];
  const [x, y, z, u, r, w] = angles.slice(offset);
  const axis = v(x, y, z);
  const spin = q().setFromAxisAngle(axis.clone().normalize(), axis.length());
  const start = joint(chain, v(u, r, w));
  const move = other.length ? brace(chain, other, start, spin) : start;
  reach(chain, move, spin, !!held);
  // The revenants and winged lords have sibling tracks for elbow, wrist and weapon, all under Root.
  if (held) {
    const grip = world(held).sub(move.c).applyQuaternion(spin).add(move.wrist);
    place(held, spin.multiply(turned(held)), grip);
  }
}

function joints(root, id) {
  const find = (name) => root.getObjectByName(name);
  if (id === 'N01' || id === 'N02') return ['UpperR', 'ForeR', 'HandR', 'Blade'].map(find);
  if (['R21', 'R25', 'V12'].includes(id)) return ['UpperR', 'ForeR', 'HandR', 'Held'].map(find);
  const grip = {
    'horde-F02': 'R_Hand',
    'horde-U05': 'R1Wrist',
    'horde-E02': 'RWrist',
    'iron-guard-shield': 'hand_l',
    ranger: 'hand_l',
  };
  const hand = find(grip[id] ?? 'HandR') ?? find('hand_r') ?? find('R_Hand') ?? find('WristR');
  return [hand.parent.parent, hand.parent, hand];
}

// Gather the loose bell sleeve behind the handle when the elbow hangs below the palm.
function sleeve(m, fore, hand, held, cb) {
  const cuff = m.scene.getObjectByName('CuffR');
  return (i) => {
    const up = v(0, 1, 0).applyQuaternion(turned(held));
    const back = delta(world(held), world(hand)).projectOnPlane(up).normalize();
    const low = delta(world(fore), world(hand)).normalize().dot(up);
    const weight = T.MathUtils.smoothstep(low, 0.21, 0.88);
    const angle = q().setFromAxisAngle(back.clone().cross(up), 0.42 * weight);
    place(cuff, angle.multiply(turned(cuff)), world(cuff).addScaledVector(back, 0.41 * weight));
    cb(i);
  };
}

// The parasol can turn inside a closed fist. Keep its shaft and canopy fixed, and approach the
// handle from the elbow side so the wrist never folds back through the wide sleeve.
function parasol(m, cb) {
  const [arm, fore, hand, held] = joints(m.scene, 'V12');
  const run = fitted('V12', m, [arm, fore, hand]);
  const show = sleeve(m, fore, hand, held, cb);
  return (i) =>
    run(
      () => {
        const [a, b, c, pivot] = [arm, fore, hand, held].map(world);
        const up = v(0, 1, 0).applyQuaternion(turned(held));
        const from = delta(pivot, c).projectOnPlane(up);
        const to = delta(pivot, b).projectOnPlane(up);
        const turn = aim(from, to);
        const wrist = delta(pivot, c).applyQuaternion(turn).add(pivot);
        const bent = elbow(a, wrist, delta(a, b), a.distanceTo(b), b.distanceTo(c));
        const [top, lower, palm] = [arm, fore, hand].map(turned);
        place(arm, aim(delta(a, b), delta(a, bent)).multiply(top));
        place(fore, aim(delta(b, c), delta(bent, wrist)).multiply(lower), bent);
        place(hand, turn.multiply(palm), wrist);
      },
      show,
      i,
    );
}

// With both hands on the long hammer, the palms slide and turn independently.
// Each row stores the pose, both turns and wrist displacements, then the slide along the handle in metres.
function overhead(m, cb) {
  const right = joints(m.scene, 'visitor-T1');
  const left = ['ArmL', 'ForeL', 'HandL'].map((name) => m.scene.getObjectByName(name));
  const lift = shoulders(m);
  const moving = [...right, ...left, ...lift.bones];
  if (m.haft) moving.push(m.haft);
  const run = fitted('visitor-T1', m, moving);
  return (i) => {
    const row = maul.get(i);
    if (!row) return cb(i);
    run(
      () => {
        lift.move(i);
        pose(right, row, []);
        pose(left, row, [], 7);
        if (row[13] && m.haft) {
          m.haft.translateY(row[13]);
          m.haft.updateMatrixWorld(true);
        }
      },
      cb,
      i,
    );
  };
}

/** Use the same correction while baking body, separate gear, effects and distant silhouettes. */
export function clear(id, m, cb) {
  const cast = id === 'blademaster' ? spin(m, cb) : id === 'V13' ? shroud(m, cb) : cb;
  const grip = id === 'V12' ? parasol(m, cast) : locks(id, m, cast);
  const arms = separate(id, m, gripTurns(id, m, grip));
  const paint = id === 'visitor-T1' ? overhead(m, arms) : grasp(id, m, arms);
  const other = id === 'iron-guard' ? offsets('iron-guard-shield', m, paint) : paint;
  return offsets(id, m, atRest(id, m, other));
}

function offsets(id, m, cb) {
  if (!keys[id]) return cb;
  const frames = new Map(keys[id].map((row) => [row[0], row]));
  const chain = joints(m.scene, id);
  const supporting = ['N01', 'N02', 'R25'].includes(id)
    ? ['UpperL', 'ForeL', 'HandL'].map((s) => m.scene.getObjectByName(s))
    : [];
  const run = fitted(id, m, [...chain, ...supporting]);
  return (i) => {
    const change = frames.get(i);
    if (!change) return cb(i);
    run(() => pose(chain, change, supporting), cb, i);
  };
}

// Keep the upper folds inside the standard on the warden's back. Undo the turn at
// the next joint so the hem can keep its original direction through a charge or fall.
export function drape(body, standard, cb) {
  const rod = standard.scene.getObjectByName('Pole');
  const yard = standard.scene.getObjectByName('Yard');
  const panels = ['R', 'M', 'L'].map((side) => [1, 2].map((n) => body.scene.getObjectByName('Cape' + side + n)));
  return (i) => {
    const across = world(panels[0][0]).sub(world(panels[2][0])).normalize();
    const up = world(yard).sub(world(rod)).normalize();
    const out = across.clone().cross(up).normalize();
    const saved = [];
    for (const [root, middle] of panels) {
      const hang = world(middle).sub(world(root));
      const angle = Math.atan2(hang.dot(out), -hang.dot(up)) - 0.164;
      if (angle <= 0) continue;
      const turn = q().setFromAxisAngle(across, angle);
      saved.push([root, root.quaternion.clone()], [middle, middle.quaternion.clone()]);
      twist(root, turn);
      twist(middle, turn.invert());
    }
    cb(i);
    for (const [bone, rotation] of saved) {
      bone.quaternion.copy(rotation);
      bone.updateMatrixWorld(true);
    }
  };
}

// Pivot the pennant at its harness as the warden reaches back. Its pole stays straight while the
// hem swings clear of the crown. The last two angles are pitch and lateral tilt in the pole's own axes.
export function banner(model, i, cb) {
  const row = billow[i];
  if (!row) return cb(i);
  const [flutter, pitch, tilt] = Array.isArray(row) ? row : [row];
  const [right, left, rod, yard] = ['ClothR1', 'ClothL1', 'Pole', 'Yard'].map((k) => model.scene.getObjectByName(k));
  const along = world(right).sub(world(left)).normalize();
  const moved = [right, left, rod];
  const saved = moved.map((b) => b.quaternion.clone());
  const swing = q().setFromAxisAngle(along, flutter);
  twist(right, swing);
  twist(left, swing);
  if (pitch || tilt) {
    const side = along
      .clone()
      .cross(world(yard).sub(world(rod)))
      .normalize();
    const axis = along.multiplyScalar(pitch).addScaledVector(side, tilt);
    const size = axis.length();
    twist(rod, q().setFromAxisAngle(axis.normalize(), size));
  }
  cb(i);
  for (const [j, b] of moved.entries()) {
    b.quaternion.copy(saved[j]);
    b.updateMatrixWorld(true);
  }
}
