// Souls leave the tomb, wheel around the stone wyrm and dive into its jaws, one after another.
import * as T from 'three/webgpu';
import { ROUSE } from '../data/rise.ts';
import { bell, ease } from './geometry.mjs';
import { debris, fx, sheets } from './oak-fx.mjs';
import { BREATH } from './oak-sheet.mjs';
import { SHEDS } from './ritual-stone.mjs';
import paths from './sockets.json';
import { looseSouls } from './wyrm-souls.mjs';

const MAWS = ['Maw2', 'Maw0', 'Maw1'];
/** Seconds from the tomb to the jaws, and between two souls. */
const FLIGHT = 5.6;
const GAP = 0.83;
const TOMB = new T.Vector3(-4.6, 4.2, 0);
const goal = new T.Vector3();
const spot = new T.Vector3();
const next = new T.Vector3();

function maw(s, j) {
  const [bone, x, y, z] = paths.F06.body[MAWS[j]];
  return s.frame.worldToLocal(s.root.getObjectByName(bone).localToWorld(goal.set(x, y, z)));
}
/** `u` of the way: out of the tomb, a turn and a half around the body, and down into `end`. */
function flight(out, u, i, end) {
  const a = Math.PI + (i % 2 ? 1 : -1) * (u * 9.2 + 0.3);
  const wide = 4.1 + 1.1 * Math.sin(i * 2.1);
  out.set(0.6 + wide * 1.15 * Math.cos(a), 2.1 + 0.75 * (i % 4) + 0.7 * Math.sin(u * 8 + i), wide * Math.sin(a));
  out.lerp(TOMB, 1 - ease(u / 0.22));
  return out.lerp(end, ease((u - 0.68) / 0.32));
}
function soul(s, i, age, k) {
  const cycle = GAP * looseSouls.length;
  const since = age - i * GAP;
  if (since < 0 || since % cycle > FLIGHT) return;
  const n = i + looseSouls.length * Math.floor(since / cycle);
  const u = (since % cycle) / FLIGHT;
  const life = k * bell(u, 0, 0.1, 0.86, 1);
  if (life < 0.02) return;
  const end = maw(s, n % 3).clone();
  const at = (f) => s.frame.localToWorld(flight(new T.Vector3(), Math.max(0, f), n, end));
  spot.copy(at(u));
  next.copy(at(u + 0.012)).sub(spot);
  const { model, mixer, duration } = looseSouls[i];
  const scale = (1.3 * (0.35 + 0.65 * life)) / model.userData.rigHeight;
  model.visible = true;
  model.position.copy(spot);
  model.rotation.set(0, Math.atan2(next.x, next.z), 0);
  model.rotateX(0.9);
  model.scale.set(scale, scale * (1 + 0.5 * ease((u - 0.68) / 0.3)), scale);
  mixer.setTime(duration * (0.2 + 0.5 * ((u * 2.3) % 1)));
  model.updateMatrixWorld(true);
  sheets.plume(
    BREATH,
    11 + i,
    0.25,
    [0.3, 0.16, 1.15],
    13,
    (f) => at(u - 0.14 * f),
    (f) => life * (0.6 - 0.55 * f),
  );
  fx.spark(spot, 0.8 * life, 0.5, [0.35, 0.4, 1]);
}

/** Called within the horde's effect frame. */
export function wyrmRite(s) {
  const { clock } = s;
  if (s.awake && clock.exit < 0) {
    const k = (1 - s.fade) * (1 - ease((clock.wake - ROUSE[1]) / 0.6));
    if (k > 0) for (let i = 0; i < looseSouls.length; i++) soul(s, i, clock.age - 0.4, k);
  }
  shed(s);
}
function shed(s) {
  const { clock, root } = s;
  for (const [i, [clip, at, bone, r]] of SHEDS.entries()) {
    // a wyrm called to the fight throws it all off at once
    const age = (clip === 'Exit' ? clock.exit - Math.min(at, s.taken ?? at) : clock.wake - at) - 0.04;
    if (age < 0 || age > 1.6) continue;
    s.shed ??= [];
    s.shed[i] ??= root
      .getObjectByName(bone)
      .getWorldPosition(new T.Vector3())
      .setY(root.getObjectByName(bone).getWorldPosition(goal).y + 0.4 * r);
    debris(s.shed[i], r, age, 17 + 9 * i, 0, false);
    for (let j = 0; j < 12; j++)
      fx.toss(
        s.shed[i],
        j,
        31 + 17 * i,
        age,
        r * 2.1,
        r * 0.8,
        r * 0.42 * (1 - ease((age - 0.9) / 0.6)),
        0,
        fx.props.basalt,
      );
    if (bone !== 'Root' && age < 0.16) fx.spark(s.shed[i], r, 1.1 * (1 - age / 0.16), [0.45, 0.12, 1.4]);
  }
}
