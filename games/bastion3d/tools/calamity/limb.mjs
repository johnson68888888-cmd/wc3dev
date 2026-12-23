// Shared by the calamities' bodies: an arm of two bones that reaches a point, and turning a bone about its own joint.
import { Matrix4, Quaternion, Vector3 } from 'three';

const { min, max, sqrt } = Math;
const ONE = new Vector3(1, 1, 1);
export const turnOf = (m) => new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(m));
/** The matrix that turns the art about `at` and then carries it with `up`. */
export const turned = (up, at, rot) =>
  up
    .clone()
    .multiply(new Matrix4().compose(at, rot, ONE))
    .multiply(new Matrix4().makeTranslation(at.clone().negate()));
/** Lays the bone that went from `a` to `b` between two places, rolled as `like` would have it; a gap is drawn out. */
export function laid(a, b, from, to, like) {
  const was = b.clone().sub(a);
  const now = to.clone().sub(from);
  const rolled = was.clone().applyQuaternion(like).normalize();
  const rot = new Quaternion().setFromUnitVectors(rolled, now.clone().normalize()).multiply(like);
  const axis = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), was.clone().normalize());
  const m = new Matrix4().compose(from, rot.multiply(axis), new Vector3(1, now.length() / was.length(), 1));
  return m.multiply(new Matrix4().compose(a, axis, ONE).invert());
}
/** Where the elbow of an arm with parts `a` and `b` long stands between `top` and `hand`, bent towards `pole`. */
export function bentAt(top, hand, a, b, pole) {
  const to = hand.clone().sub(top);
  const d = min(to.length(), (a + b) * 0.999);
  const dir = to.normalize();
  const c = min(1, max(-1, (a * a + d * d - b * b) / (2 * a * d)));
  const out = pole.addScaledVector(dir, -pole.dot(dir)).normalize();
  return top
    .clone()
    .addScaledVector(dir, a * c)
    .addScaledVector(out, a * sqrt(1 - c * c));
}
/** The turn that lays the art's hand, whose fingers point along `own`, with them along `f` and its first finger's side
 *  to `ahead`. */
export function palmed(own, f, ahead) {
  const basis = (fingers, side) => {
    const x = side.clone().addScaledVector(fingers, -side.dot(fingers)).normalize();
    return new Matrix4().makeBasis(x, fingers, x.clone().cross(fingers));
  };
  const was = new Quaternion().setFromRotationMatrix(basis(own, new Vector3(1, 0, 0))).invert();
  return new Quaternion().setFromRotationMatrix(basis(f, ahead)).multiply(was);
}
/** Which way something held points (`az` 0 ahead, + to the right, `el` up) and which way the knuckles round it look
 *  (`cut` 0 down or ahead, 90 to the left), in degrees. */
export function heldAt(az, el, cut) {
  const { sin, cos, PI } = Math;
  const [a, e, c] = [az, el, cut].map((d) => (d * PI) / 180);
  const along = new Vector3(cos(e) * cos(a), sin(e), cos(e) * sin(a));
  const down = new Vector3(sin(e) * cos(a), -cos(e), sin(e) * sin(a));
  const edge = down.multiplyScalar(cos(c)).addScaledVector(new Vector3(sin(a), 0, -cos(a)), sin(c));
  const stand = new Matrix4().makeBasis(edge.clone().cross(along).negate(), along, edge);
  return { along, edge, turn: new Quaternion().setFromRotationMatrix(stand) };
}
