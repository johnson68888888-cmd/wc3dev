// Slide and roll each palm on the grip. Move the elbow around the shoulder-wrist line
// without changing the arm lengths, and let both hands follow a turn about a fixed impact point.
import { readFileSync as read } from 'node:fs';
import * as T from 'three';
import { world } from './legs.mjs';
import { fitted, place, turn, turned } from './limbs.mjs';
import { pauldrons, shrug } from './pauldrons.mjs';
import { elbow } from './ram-motion.mjs';
import { maul } from './tide-motion.mjs';

const rows = JSON.parse(read('native/bastion/data/bake/brace.json'));
const v = () => new T.Vector3();
const rotate = (axis, radians) => new T.Quaternion().setFromAxisAngle(axis, radians);
const vec = (a, b) => b.clone().sub(a);
const align = (a, b) => new T.Quaternion().setFromUnitVectors(a.normalize(), b.normalize());

function seatPalm([arm, fore, hand], grip, axis, [slide, roll, swing, cuff], lift, arc) {
  if (!lift && !arc && !slide && !roll && !swing && !cuff) return;
  const [a, b, c] = [arm, fore, hand].map(world);
  const [upper, lower, palm] = [arm, fore, hand].map(turned);
  const twist = rotate(axis, roll);
  const reach = vec(grip, c).applyQuaternion(twist).add(grip).addScaledVector(axis, slide);
  if (lift) {
    const start = a.clone();
    shrug(lift.bones, lift.angles);
    a.copy(world(arm));
    b.sub(start).add(a);
    c.sub(start).add(a);
  }
  if (arc) {
    pivot(reach, arc);
    twist.premultiply(arc.rotation);
  }
  const line = vec(a, reach);
  const high = a.distanceTo(b);
  const low = b.distanceTo(c);
  const wrist = a.clone().add(line.clampLength(Math.abs(high - low) + 0.000001, high + low));
  const along = vec(a, wrist).normalize();
  const pole = vec(a, b)
    .applyQuaternion(align(vec(a, c), along.clone()))
    .applyAxisAngle(along, swing);
  const mid = elbow(a, wrist, pole, high, low);
  const top = align(vec(a, b), vec(a, mid)).multiply(upper);
  const bent = align(vec(b, c), vec(mid, wrist)).multiply(lower);
  const cover = rotate(vec(mid, wrist).normalize(), cuff).multiply(bent);
  const sibling = arm.parent === fore.parent;
  place(arm, top);
  place(fore, cover, sibling && mid);
  place(hand, twist.multiply(palm), sibling && wrist);
}

// Test for a shared grip in the original wrist frame. A turn about the shaft changes
// the wrist's position without releasing the fingers.
export function contactPoint(id, i, blade, hand, side = 0) {
  const point = world(hand);
  const row = rows[id]?.find((p) => p[0] === i);
  const first = 1 + 4 * side;
  if (!row || (!row[first] && !row[first + 1])) return point;
  const axis = v().set(0, 1, 0).applyQuaternion(turned(blade));
  const at = world(blade);
  return point
    .sub(at)
    .applyAxisAngle(axis, -row[first + 1])
    .add(at)
    .addScaledVector(axis, -row[first]);
}

function pivot(point, { origin, rotation }) {
  point.sub(origin).applyQuaternion(rotation).add(origin);
}

// Four values per hand, then the guard's collar rotations (xy per side) and the hammer turn (xyz).
// The handle has already slid by the distance in maul. Apply the same pivot with or without its mesh.
function brace(hands, shoulders, prop, blade, item, i, row) {
  const hand = hands[1][2];
  const grip = prop ? hand.localToWorld(v().fromArray(prop.at)) : world(blade);
  const axis = prop
    ? v().fromArray(prop.along).transformDirection(hand.matrixWorld)
    : v().set(0, 1, 0).applyQuaternion(turned(blade));
  const keep = item && [turned(item), world(item)];
  const arc = prop &&
    row.length > 12 && {
      origin: grip.clone().addScaledVector(axis, prop.top + (maul.get(i)?.[13] ?? 0)),
      rotation: turn(row, 12),
    };
  if (keep && arc) {
    keep[0].premultiply(arc.rotation);
    pivot(keep[1], arc);
  }
  for (const [j, arm] of hands.entries()) {
    if (row.length <= j * 4) break;
    const lift = shoulders && row.length > 8 && { bones: shoulders[j], angles: row.slice(8 + j * 2) };
    seatPalm(arm, grip, axis, row.slice(j * 4), lift, arc);
  }
  if (item) place(item, ...keep);
}

export function gripTurns(id, m, cb) {
  const show = pauldrons(id, m, cb);
  if (!rows[id]) return show;
  const hammer = id === 'visitor-T1';
  const find = (name) => m.scene.getObjectByName(name);
  const hands = ['L', 'R'].map((side) => [hammer ? 'Arm' : 'Upper', 'Fore', 'Hand'].map((name) => find(name + side)));
  const prop = hammer ? find('actor').userData.props[0] : null;
  const blade = hammer ? null : find('Blade');
  const frames = new Map(rows[id].map(([i, ...values]) => [i, values]));
  const shoulders = hammer && ['L', 'R'].map((side) => [find('Clav' + side), find('Castle' + side)]);
  const item = hammer && m.haft;
  const moving = hands.flat();
  if (item) moving.push(item);
  if (shoulders) moving.push(...shoulders.flat());
  const run = fitted(id, m, moving);
  return (i) => {
    const row = frames.get(i);
    if (!row) return show(i);
    run(() => brace(hands, shoulders, prop, blade, item, i, row), show, i);
  };
}
