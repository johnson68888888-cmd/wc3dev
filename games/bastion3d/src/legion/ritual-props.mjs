// What a boss does to its prison: the cocoon splits down the seam, the cage loses its chains, its roof and its gates.
import * as T from 'three/webgpu';
import { RISE, SNAPS } from '../data/rise.ts';
import { bell, ease } from './geometry.mjs';
import { pushes, swell } from './ritual-shell.mjs';
import { Rope } from './rope.ts';

const both = [-1, 1];
const tip = new T.Vector3();
const CLAWS = ['3_Left_Limb_2', '3_Right_Limb_1', '1_Left_Limb_2', '1_Right_Limb_2'];
/** Always against the shell: her raised knees and her crown. */
const PRESSED = ['2_Left_Limb_1', '2_Right_Limb_1', '2_Left_Limb_2', '2_Right_Limb_2'];
/** How far the shell stands open: hooked, held, then shouldered wider by the abdomen. */
export const seam = (e) => 0.1 * ease(e / 0.14) + 0.62 * ease((e - 0.16) / 0.22) + 0.26 * ease((e - 1.1) / 0.45);
const heart = (t) => bell(t % 1.33, 0, 0.09, 0.11, 0.3) + 0.6 * bell(t % 1.33, 0.27, 0.36, 0.38, 0.72);

/** A bang that rings out: 1 at its start, trembling to nothing. */
const ring = (r) => (r < 0 || r > 1.2 ? 0 : Math.exp(-5.5 * r) * Math.cos(38 * r));

const piecesOf = (shell) => Object.fromEntries(shell.children.map((m) => [m.name, m]));
export function cocoon(shell, body) {
  const parts = piecesOf(shell);
  const { size, base } = RISE.F04;
  const bones = [...CLAWS, ...PRESSED].map((n) => body.getObjectByName(n));
  return (c) => {
    const e = c.exit;
    const fast = c.wake > 0 ? 1.7 : 1;
    c.beat = heart(c.t * fast);
    swell.value = e < 0 ? c.beat * 0.011 : 0;
    for (let i = 0; i < bones.length; i++) {
      bones[i].getWorldPosition(tip);
      shell.parent.worldToLocal(tip).divideScalar(size);
      const closed = 1 - ease(e / 0.3);
      const inside = i < 4 ? ease((Math.hypot(tip.x, tip.z) - 0.12) / 0.12) * 0.055 : 0.075;
      pushes[i].set(tip.x, tip.y - base, tip.z, inside * closed);
    }
    const split = seam(e);
    const spring = 0.09 * ring(e - 0.4) + 0.05 * ring(e - 1.55);
    const jolt = c.wake > 0 && e < 0 ? 0.012 * Math.sin(c.t * 21) * bell(c.wake % 0.8, 0, 0.1, 0.2, 0.6) : 0;
    for (const s of both) {
      const part = parts[`shell${s}`];
      part.rotation.y = -s * (split + spring);
      part.rotation.x = s * (0.24 * split + 0.6 * spring) + jolt;
      part.rotation.z = 0.16 * split;
    }
  };
}

/** Torn off at `r` = 0 (m/s): flies, tumbles and lies flat. Lengths come back as shares of the cage's size. */
function fling(part, r, [vx, vy, vz], roll) {
  const home = part.userData.home;
  const { size, base } = RISE.F08;
  if (r <= 0) return void part.position.copy(home);
  const y = (home.y + base) * size;
  const land = (vy + Math.sqrt(vy * vy + 32 * (y - 0.12))) / 16;
  const air = Math.min(r, land);
  const slide = 0.22 * (1 - Math.exp(-5 * Math.max(0, r - land)));
  const far = air + slide;
  const hop = r > land ? 0.16 * Math.abs(Math.sin((r - land) * 11)) * Math.exp(-6 * (r - land)) : 0;
  part.position.set(
    home.x + (vx * far) / size,
    home.y + (vy * air - 8 * air * air + hop) / size,
    home.z + (vz * far) / size,
  );
  part.rotation.order = 'YZX';
  const k = air / land;
  part.rotation.y = roll * k;
  part.rotation.z = -Math.PI * 0.5 * k ** 1.4;
}

/** How high a bang `r` seconds ago has thrown the lid: up, down, and one small bounce. */
const knock = (r) => {
  if (r < 0) return 0;
  return Math.max(0, 1.5 * r - 7.5 * r * r) + Math.max(0, 0.7 * (r - 0.2) - 7.5 * (r - 0.2) ** 2);
};
function roof(part, c) {
  const r = c.exit - SNAPS.throw;
  if (r <= 0) {
    part.rotation.z = 0.55 * (knock(c.wake - SNAPS.roof) + (c.hold >= 0 && c.exit < 0 ? knock(c.hold - 0.8) : 0));
    return;
  }
  const u = Math.min(1, r / 0.32);
  const back = r - 0.32;
  const bounce = back > 0 ? 0.3 * Math.abs(Math.sin(8.5 * back)) * Math.exp(-3.4 * back) : 0;
  part.rotation.z = 1.98 * u * (2 - u) - bounce;
}

/** Post, m from the middle of the cage: above and behind, and at the foot. */
const POSTS = [
  [-2, 4.5, 2.25],
  [-2.1, 0.45, 2.25],
];
const mid = new T.Vector3();
function chains(body) {
  const links = [];
  for (const [side, s] of [
    ['R', 1],
    ['L', -1],
  ]) {
    const arm = body.getObjectByName(`${side}_Forearm`);
    const wrist = body.getObjectByName(`${side}_Hand`);
    for (const [x, y, z] of POSTS)
      links.push({ arm, wrist, side, high: y > 1, post: new T.Vector3(x, y, z * s), at: new T.Vector3(), rope: null });
  }
  return links;
}
function pull(k, frame, c, dt) {
  k.wrist.getWorldPosition(k.at);
  frame.worldToLocal(k.at.lerp(k.arm.getWorldPosition(mid), 0.12));
  k.rope ??= new Rope(k.at, k.post, 14, k.high ? 1.06 : 1.12);
  const gone = c.wake - SNAPS[k.side];
  if (gone > 0 && k.rope.cut < 0) k.rope.snap(k.high ? 0.42 : 0.3, gone < 0.2 ? 8 : 0);
  if (c.exit > SNAPS.gate) k.rope.loose = true;
  k.rope.step(dt, k.at, k.post);
}

export function cage(shell, body) {
  const parts = piecesOf(shell);
  for (const p of Object.values(parts)) p.userData.home = p.position.clone();
  const irons = chains(body);
  return (c, dt) => {
    for (const k of irons) pull(k, shell.parent, c, dt);
    c.ropes = irons;
    roof(parts.roof, c);
    const r = c.exit - SNAPS.gate;
    const shock = ring(c.wake - SNAPS.R) + ring(c.wake - SNAPS.L) + ring(c.wake - SNAPS.roof) + 2 * ring(r);
    shell.rotation.z = 0.007 * shock;
    shell.rotation.x = 0.005 * (ring(c.wake - SNAPS.R) - ring(c.wake - SNAPS.L));
    fling(parts.lock, r, [5.2, 3.4, 0.9], 4);
    for (const s of both) {
      fling(parts[`chain${s}`], r - 0.02, [3.4, 1.4, s * 2.6], s * 1.2);
      fling(parts[`gate${s}`], r, [2.7, 2.3, s * 3.3], -s * 0.8);
      if (r <= 0) parts[`gate${s}`].rotation.y = s * 0.03 * shock;
    }
    c.beat = 0;
  };
}
