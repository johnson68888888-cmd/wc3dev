// A hand that carries a weapon stays in line with its arm. The clips turned the fist with the blade and left the arm
// behind, until the wrist was folded like a hinge. In a stance and on the way the hand straightens and the weapon goes
// with it. In a blow the weapon keeps its path: the elbow swings out until the arm lies behind the hand.
import * as T from 'three';
import { world } from './legs.mjs';
import { place, turned } from './limbs.mjs';

const R = Math.PI / 180;
const { clamp, smoothstep } = T.MathUtils;
/**
 * The hand of a body and what it carries. `askew`: how far the hilt may turn in the fist, `fold`: how
 * far the wrist may stay bent so that the point hangs, `seat`: how far it moves into
 * the palm, in the frame of the hand. In degrees and units of the model.
 */
export const HANDS = {
  N01: { side: 'R', holds: 'Blade', askew: 16 },
  N02: { side: 'R', holds: 'Blade', askew: 16 },
  R21: { side: 'R', holds: 'Held', askew: 13, fold: 36, seat: [0, 0, 0.056] },
};
/** How far a wrist may fold at rest, and how far the elbow may swing out for it in a blow. */
const FOLD = 22;
const SWING = 50 * R;

const under = (b, top) => !!b && (b === top || under(b.parent, top));
const about = (axis, angle) => new T.Quaternion().setFromAxisAngle(axis, angle);

/** What the body is made of, once: which way the straight hand points in the frame of its bone. */
export function wrists(m) {
  const ask = HANDS[m.owner];
  if (!ask) return null;
  const find = (name) => m.scene.getObjectByName(name);
  const s = m.parts[0].skeleton;
  const flat = (bone) => s.boneInverses[s.bones.indexOf(bone)].clone().invert();
  const [upper, fore, hand, held] = ['Upper', 'Fore', 'Hand'].map((n) => find(n + ask.side)).concat(find(ask.holds));
  const elbow = new T.Vector3().setFromMatrixPosition(flat(fore)).applyMatrix4(flat(hand).invert());
  const tips = ['Thumb', 'Claw', 'Nail'].map((n) => find(n + ask.side)).filter((b) => b && !under(b, hand));
  return { ...ask, upper, fore, hand, held, tips, chest: find('Chest'), straight: elbow.negate().normalize() };
}
/** How the hand is folded against the arm that ends at the elbow `from`: an axis in the world and an angle. */
function fold(w, from) {
  const now = w.straight.clone().applyQuaternion(turned(w.hand));
  const arm = world(w.hand).sub(from).normalize();
  const axis = now.clone().cross(arm);
  return { angle: now.angleTo(arm), axis: axis.lengthSq() < 1e-9 ? new T.Vector3(0, 1, 0) : axis.normalize() };
}
/** How the hand lies against the chest: near the stance the weapon may follow, far from it not. */
export const bearing = (w) => turned(w.chest).invert().multiply(turned(w.hand));

function round(bone, pivot, turn) {
  place(bone, turn.clone().multiply(turned(bone)), world(bone).sub(pivot).applyQuaternion(turn).add(pivot));
}
/** Turns the elbow about the line from the shoulder to the wrist, where the wrist folds least. */
function swing(w, share) {
  const [a, b, c] = [w.upper, w.fore, w.hand].map(world);
  const axis = c.clone().sub(a).normalize();
  const at = (angle) => b.clone().sub(a).applyQuaternion(about(axis, angle)).add(a);
  let best = [Number.POSITIVE_INFINITY, 0];
  for (let i = -25; i <= 25; i++) {
    const angle = (SWING * i) / 25;
    const cost = fold(w, at(angle)).angle + 0.35 * Math.abs(angle) * Math.abs(angle);
    if (cost < best[0]) best = [cost, angle];
  }
  const turn = about(axis, best[1] * share);
  const hand = turned(w.hand);
  const [p, q] = [world(w.held), turned(w.held)];
  const tips = w.tips.map((t) => [t, world(t), turned(t)]);
  place(w.upper, turn.clone().multiply(turned(w.upper)));
  place(w.fore, turn.clone().multiply(under(w.fore, w.upper) ? turned(w.fore) : turned(w.fore)), at(best[1] * share));
  place(w.hand, hand, c);
  for (const [t, spot, way] of tips) place(t, way, spot);
  place(w.held, q, p);
}
/** Straightens the wrist in the pose the body stands in. `follow`, 0 to 1: how much the weapon goes with the hand. */
export function unfold(w, follow) {
  if (follow < 1) swing(w, 1 - follow);
  const { angle, axis } = fold(w, world(w.fore));
  const over = Math.max(0, angle - (w.fold ?? FOLD) * R);
  const askew = Math.min(over, w.askew * R);
  const all = askew + (over - askew) * follow;
  const wrist = world(w.hand);
  const lies = turned(w.held);
  const along = new T.Vector3(0, 1, 0).applyQuaternion(lies);
  const from = world(w.held);
  const grip = from.clone().addScaledVector(along, wrist.clone().sub(from).dot(along));
  const turn = about(axis, all);
  for (const b of w.tips) round(b, wrist, turn);
  round(w.hand, wrist, turn);
  const to = grip.clone().sub(wrist).applyQuaternion(turn).add(wrist);
  if (w.seat) to.add(new T.Vector3(...w.seat).applyQuaternion(turned(w.hand)));
  const way = about(axis, all - askew);
  place(w.held, way.clone().multiply(lies), from.sub(grip).applyQuaternion(way).add(to));
}
/** 1 in the stance `rest`, 0 once the hand is turned well away from it. */
export const near = (w, rest) => 1 - smoothstep(clamp(bearing(w).angleTo(rest) / R, 0, 180), 12, 60);
