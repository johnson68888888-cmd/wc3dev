// Hand in the socket frame, in millimetres. X points to the head of the staff, Y out through the
// knuckles, Z from the wrist towards the shaft. Each grip leaves room for its own ferrules.
import * as T from 'three';

const vector = (x, y, z) => new T.Vector3(x, y, z);
const axis = vector(1, 0, 0);
const point = (x, r, degrees) => {
  const a = (degrees * Math.PI) / 180;
  return vector(x, r * Math.cos(a), r * Math.sin(a));
};
const pad = (x) => Math.sign(x) * Math.abs(x) ** 0.83;

function shapePad(here, width, depth, x, y, t, thumb) {
  const fold = Math.cos(3.42 * Math.PI * x);
  if (!thumb) here.z += width * 0.154 * x * t ** 2;
  here.y += depth * Math.max(0, y) * fold * 0.095 * t;
}

// Round the sides and flatten the pad of each phalanx. Cap the ends inside the adjoining knuckle.
export function loft(mesh, rows, sides, swatch, straight = false, thumb = false) {
  const [u, v, span = 40] = swatch;
  const { points, uv, faces } = mesh;
  const seam = ((thumb ? 1 : -1) * Math.PI) / 2;
  const start = points.length;
  const last = rows.length - 1;
  const stride = sides + 1;
  for (const [i, [p, width, depth]] of rows.entries()) {
    const next = rows[Math.min(last, i + 1)][0];
    const prior = rows[Math.max(0, i - 1)][0];
    const dir = straight ? vector(0, 0, 1) : next.clone().sub(prior).normalize();
    const side = dir.clone().cross(axis).normalize();
    const up = side.clone().cross(dir).normalize();
    for (let j = 0; j <= sides; j++) {
      const a = (2 * Math.PI * (j % sides)) / sides + seam;
      const x = pad(Math.cos(a));
      const y = pad(Math.sin(a));
      const here = p
        .clone()
        .addScaledVector(up, x * width)
        .addScaledVector(side, y * depth);
      if (straight) shapePad(here, width, depth, x, y, i / last, thumb);
      points.push(here);
      mesh.joints?.push(rows[i][3]);
      uv.push((u + span * (j / sides - 0.5)) / 2048, (v + span * (i / last - 0.5)) / 2048);
      if (!i || !j) continue;
      const right = start + stride * i + j;
      const left = right - 1;
      faces.push(left - stride, right - stride, left, right - stride, right, left);
    }
  }
  const end = start + stride * last;
  for (let i = 1; i < sides - 1; i++) faces.push(start, start + i + 1, start + i, end, end + i, end + i + 1);
}

function heel(mesh, { wrist: w, radius: r, step: s, offset: a, palm, arm }) {
  const ring = (t, k, y, width, depth) => [
    vector(w.x + k * (a - w.x), w.y + y * (r + s * 0.5 - w.y), (1 - t) * w.z),
    width * s,
    depth * s,
  ];
  const rows = [
    ring(-0.52, 0, 0, 0.55, 0.47),
    ring(-0.09, 0, 0, 1.14, 0.84),
    ring(0.14, 0.21, 0.12, 1.34, 0.98),
    ring(0.36, 0.52, 0.42, 1.6, 1.03),
    ring(0.56, 0.77, 0.82, 1.77, 0.83),
    ring(0.79, 0.94, 1, 1.89, 0.6),
    ring(0.96, 1, 1, 1.89, 0.49),
    ring(1.08, 1, 1, 1.55, 0.25),
  ];
  const start = mesh.points.length;
  loft(mesh, rows, 18, palm, true);
  if (arm) wristBand(mesh.points, start, rows, arm, w, s);
}

// Sink the two innermost rings into the sleeve along the forearm. The crease half-way to
// the knuckles follows the hand. This keeps the wrist covered as a vertical staff pitches over.
function wristBand(points, start, rows, arm, wrist, step) {
  const q = new T.Quaternion().setFromUnitVectors(vector(0, 0, 1), arm);
  const turn = new T.Quaternion();
  for (const [i, weight] of [1, 0.78, 0.25].entries()) {
    const [origin] = rows[i];
    const at = i === 2 ? origin : wrist.clone().addScaledVector(arm, -step * (i ? 0.337 : 1.53));
    turn.identity().slerp(q, weight);
    for (let j = 0; j <= 18; j++) {
      const p = points[start + 19 * i + j];
      p.sub(origin).applyQuaternion(turn).multiplyScalar([1.84, 1.21, 1.04][i]).add(at);
    }
  }
}

function thumb(mesh, { radius: r, step: s, offset: a, wrist: w, nail, claws, release, open = 0 }) {
  const root = (t, edge, width, height) => {
    const x = T.MathUtils.lerp(w.x, a + 0.93 * s, t);
    const y = T.MathUtils.lerp(w.y, 0.27 * s, t);
    const z = T.MathUtils.lerp(w.z, -r - 0.8 * s, t);
    return [vector(x + edge * s, y, z), width * s, height * s];
  };
  const turn = (x, angle, width, rise) => [point(a + x * s, r + s * rise, -angle), width * s, width * s * 0.9];
  const rows = [
    root(0.04, 0.24, 0.36, 0.3),
    root(0.34, 0.43, 0.74, 0.64),
    root(0.7, 0.17, 0.86, 0.78),
    turn(1.18, 98, 0.75, 0.72),
    turn(1.44, 119, 0.61, 0.55),
    turn(1.64, 133, 0.55, 0.5),
    turn(1.69, 149, 0.57, 0.49),
    turn(1.61, 162, 0.54, 0.49),
    turn(1.45, 173, 0.51, 0.5),
    turn(1.36, 181, 0.46, 0.48),
    turn(1.34, 186, 0.33, 0.46),
    turn(1.34, 189, 0.11, 0.48),
  ];
  if (claws || release) {
    if (claws)
      rows.splice(
        -2,
        2,
        turn(1.32, 188, 0.34, 0.51),
        turn(1.29, 197, 0.25, 0.58),
        turn(1.24, 209, 0.156, 0.616),
        turn(1.18, 218, 0.031, 0.62),
      );
    const reach = vector(0, 0, 0);
    const path = rows.map(([p], i) =>
      p.clone().addScaledVector(axis, s * (claws ? 1.084 : 0.93) * T.MathUtils.smoothstep(i, 3, 11)),
    );
    for (let i = 4; i < rows.length; i++) {
      const length = (i - 4) / (rows.length - 5);
      reach
        .copy(path[i])
        .sub(path[i - 1])
        .applyAxisAngle(axis, open * (0.69 + 1.772 * length));
      rows[i][0].copy(rows[i - 1][0]).add(reach);
    }
  }
  loft(mesh, rows, 10, nail, false, true);
}

function curl(mesh, { radius: r, step: s, offset: a, skin, tilt, claws, open = 0 }, i) {
  const size = [1, 1.035, 0.956, 0.844][i];
  const reach = [144, 165, 153, 124][i];
  const x = [1.5, 0.49, -0.5, -1.41][i];
  const row = (deg, width, depth) => {
    const angle = (deg / 160) * reach;
    const center = a + (x - Math.sin((Math.PI * deg) / 300) * (tilt + 0.081 * x)) * s;
    const radius = r + s * size * (0.397 + depth * 0.098);
    const tip = claws ? T.MathUtils.smoothstep(deg, 137, 178) : 0;
    const p = point(center, radius + tip * s * 0.31, angle);
    if (open && angle > 0) {
      // Extend the same lengths of finger around a larger bend radius as the shaft slips free.
      const flex = 1 - open * (0.834 + 0.028 * i);
      const radial = radius / flex;
      const a0 = ((angle * Math.PI) / 180) * flex;
      p.x += (x * open * s * 0.28 * deg) / 180;
      p.y = radius + radial * (Math.cos(a0) - 1) + open * deg * 0.033;
      p.z = radial * Math.sin(a0);
    }
    const span = s * size * (claws ? 0.892 : 1);
    return [p, width * span, depth * span];
  };
  const rows = [
    row(-48, 0.27, 0.2),
    row(-24, 0.51, 0.49),
    row(0, 0.529, 0.559),
    row(22, 0.483, 0.45),
    row(44, 0.438, 0.406),
    row(61, 0.475, 0.448),
    row(73, 0.502, 0.517),
    row(84, 0.443, 0.431),
    row(102, 0.411, 0.373),
    row(115, 0.436, 0.443),
    row(129, 0.397, 0.404),
    row(141, 0.374, 0.362),
    row(152, 0.342, 0.35),
    row(158, 0.241, 0.25),
    row(161, 0.101, 0.12),
  ];
  if (claws)
    rows.splice(-2, 2, row(159, 0.239, 0.281), row(171, 0.203, 0.175), row(186, 0.138, 0.111), row(198, 0.033, 0.029));
  loft(mesh, rows, 10, skin);
}

export function hand(fit) {
  const mesh = { points: [], faces: [], uv: [] };
  heel(mesh, fit);
  for (let i = 0; i < 4; i++) curl(mesh, fit, i);
  thumb(mesh, fit);
  return mesh;
}

// Repose only the new vertices. The rig still supplies the pose of the arm and the independent weapon.
export function unfurl(part, start, fit) {
  let prior = 0;
  return (open, arm) => {
    if (!arm && open === prior) return;
    prior = open;
    const { points, faces } = hand({ ...fit, open, arm });
    const pose = new T.BufferGeometry().setFromPoints(points).setIndex(faces);
    pose.computeVertexNormals();
    pose.applyMatrix4(fit.world);
    for (const key of ['position', 'normal']) {
      const dst = part.geometry.attributes[key];
      dst.array.set(pose.attributes[key].array, start * 3);
    }
  };
}
