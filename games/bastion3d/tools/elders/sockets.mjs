// Samples where hands, tips and soles go in the baked clips, in the units and the shape of src/legion/sockets.json.
import { Quaternion, Vector3 } from 'three';
import { vec } from '../duty/pose.mjs';

const STEPS = 200;
const round = (x, n) => +x.toFixed(n);

function put(pose, { turns, shifts }, f) {
  const n = turns[0].length / 4 - 1;
  const at = Math.min(n - 1e-6, f * n);
  const k = Math.floor(at);
  const [a, b] = [new Quaternion(), new Quaternion()];
  pose.reset();
  turns.forEach((t, i) => {
    pose.q[i].copy(a.fromArray(t, k * 4)).slerp(b.fromArray(t, k * 4 + 4), at - k);
  });
  const root = shifts.get(0);
  pose.shift[0]
    .lerpVectors(new Vector3().fromArray(root, k * 3), new Vector3().fromArray(root, k * 3 + 3), at - k)
    .sub(pose.bones[0].head);
  pose.solve();
}

/** `tips`: { name: [bone, resting point] }; `size`: metres in the game per metre of the bake. */
export function sockets(pose, clips, tips, body, size) {
  const clip = (name) => clips.find((c) => c.name === name);
  const track = (name) => {
    const out = Object.fromEntries(Object.keys(tips).map((k) => [k, []]));
    for (let i = 0; i <= STEPS; i++) {
      put(pose, clip(name), i / STEPS);
      for (const [k, [bone, at]] of Object.entries(tips))
        out[k].push(
          ...pose
            .carry(bone, vec(at))
            .multiplyScalar(size)
            .toArray()
            .map((x) => round(x, 4)),
        );
    }
    return out;
  };
  const { step, feet } = tread(pose, clip('Walk'), size);
  const anchors = Object.entries(body).map(([k, [bone, at]]) => {
    const own = vec(at).sub(pose.rest(bone)).toArray();
    return [k, [bone, ...own.map((x) => round(x, 5))]];
  });
  return { 2: track('Attack'), 3: track('Cast'), step, feet, body: Object.fromEntries(anchors) };
}

/** When each sole lands, and the ground one walking cycle covers. */
function tread(pose, clip, size) {
  const n = 120;
  const feet = [];
  let step = 0;
  for (const s of ['R', 'L']) {
    const at = [];
    for (let i = 0; i < n; i++) {
      put(pose, clip, i / n);
      at.push(pose.at(`Toe${s}`).clone());
    }
    const low = Math.min(...at.map((p) => p.y));
    const down = at.map((p) => p.y < low + 0.045);
    const lands = at.reduce((best, q, i) => (down[i] && (best < 0 || q.x > at[best].x) ? i : best), -1);
    const p = at[lands];
    feet.push([round(lands / n, 2), round(p.x * size, 4), round(p.z * size, 4)]);
    let far = 0;
    let held = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (!down[i] || !down[j]) continue;
      far += at[i].x - at[j].x;
      held++;
    }
    step += ((far / held) * n * size) / 2;
  }
  return { step: round(step, 3), feet };
}
