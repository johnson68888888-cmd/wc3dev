// The sun staff: refined from its art and turned the way the donor's hand holds it, so that it hangs on the bare wrist.
import { Matrix4, Vector3 } from 'three';
import { sharp } from '../characters/deps.mjs';
import { settle } from '../duty/rig.mjs';
import { reduce } from './reduce.mjs';

/** Share of the donor's staff: the butt clears the ground at every step. */
const LONGER = 0.93;

/** How the donor's right hand holds its staff: `along` to the head, `strike` across it, `seat` from the wrist. */
export function holdOf({ position, gear, bones }) {
  const wrist = bones.find((b) => b.name === 'HandR').head;
  const knuckle = bones.find((b) => b.name === 'Index1R').head;
  const points = [...new Set(gear.flat())].map((v) => new Vector3().fromArray(position, v * 3));
  const far = (from) => points.reduce((a, p) => (p.distanceTo(from) > a.distanceTo(from) ? p : a));
  let butt = far(points[0]);
  let head = far(butt);
  const wide = (end) =>
    points.reduce((s, p) => Math.max(s, p.distanceTo(end) < 0.25 ? p.distanceTo(end) : 0), 0) +
    points.filter((p) => p.distanceTo(end) < 0.25).length;
  if (wide(butt) > wide(head)) [butt, head] = [head, butt];
  const along = head.clone().sub(butt);
  const length = along.length();
  along.normalize();
  const fist = wrist.clone().lerp(knuckle, 0.8);
  const grip = fist.clone().sub(butt).dot(along);
  const strike = knuckle.clone().sub(wrist);
  strike.addScaledVector(along, -strike.dot(along)).normalize();
  const seat = butt.clone().addScaledVector(along, grip).sub(wrist);
  return { along, strike, seat, length: length * LONGER, share: 0.52 };
}

export async function readStaff(file, triangles, hold) {
  const prop = settle({ ...(await reduce(file, triangles)), heads: new Map() }, hold.length);
  const spin = new Matrix4().makeBasis(hold.along.clone().cross(hold.strike), hold.along, hold.strike);
  const p = new Vector3();
  for (let i = 0; i < prop.position.length; i += 3) {
    p.fromArray(prop.position, i);
    p.y -= hold.share * hold.length;
    p.applyMatrix4(spin).toArray(prop.position, i);
    p.fromArray(prop.normal, i).applyMatrix4(spin).toArray(prop.normal, i);
  }
  await age(prop.maps);
  return prop;
}

/** The art is new brass; this one has hung in smoke for years. The ruby and the red haft keep their colour. */
async function age({ color, rough }) {
  const dull = (t, edit) => edit(sharp(Buffer.from(t.getImage())).removeAlpha()).then((b) => t.setImage(b));
  await dull(color, async (img) => {
    const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < data.length; i += 3) {
      const [r, g, b] = data.subarray(i, i + 3);
      const gold = Math.min(1, Math.max(0, (g / Math.max(1, r) - 0.35) / 0.25));
      const grey = 0.3 * r + 0.59 * g + 0.11 * b;
      const to = [0.62, 0.47, 0.34].map((k) => k * grey);
      for (let c = 0; c < 3; c++) data[i + c] += (to[c] - data[i + c]) * gold * 0.8;
    }
    return sharp(data, { raw: info }).jpeg({ quality: 95 }).toBuffer();
  });
  await dull(rough, async (img) => {
    const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
    for (let i = 1; i < data.length; i += 3) data[i] = Math.max(data[i], 96);
    return sharp(data, { raw: info }).jpeg({ quality: 95 }).toBuffer();
  });
}
