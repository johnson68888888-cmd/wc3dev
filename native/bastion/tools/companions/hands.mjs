// Foot placement, torso counter-rotation and hand targets for the blademaster's unarmed demonstrations.
import { MathUtils, Vector3 } from 'three';

const v = (x, y, z) => new Vector3(x, y, z);
const ease = MathUtils.smoothstep;

function punch(t) {
  const load = ease(t, -0.921, -0.196) - ease(t, -0.212, -0.024);
  const hit = ease(t, -0.204, -0.005) - ease(t, 0.161, 0.752);
  const brake = ease(t, 0.012, 0.148) - ease(t, 0.148, 0.62);
  return {
    crouch: 0.169 * load + 0.113 * hit,
    lean: -0.177 * load + 0.411 * hit,
    turn: 0.94 * load - 1.008 * hit,
    ahead: 0.136 * hit - 0.076 * load,
    foot: 0.192 * hit,
    right: v(
      -0.391 - 0.143 * load + 0.389 * hit,
      1.23 - 0.164 * load + 0.066 * hit,
      0.441 - 0.384 * load + 0.687 * hit - 0.044 * brake,
    ),
    left: v(0.39 - 0.291 * load, 1.25 + 0.072 * load, 0.39 + 0.36 * load - 0.462 * hit),
    ready: ease(t, -1.031, -0.497) - ease(t, 0.572, 1.246),
  };
}
function lift(t) {
  const grab = ease(t, -1.061, -0.823);
  const lock = ease(t, -0.794, -0.364);
  const rise = lock - ease(t, -0.223, -0.02);
  const turn = ease(t, -0.911, -0.632) - ease(t, -0.637, -0.261);
  const slam = ease(t, -0.217, -0.012) - ease(t, 0.229, 0.897);
  return {
    crouch: 0.13 * (grab - lock) + 0.264 * slam,
    lean: 0.347 * (grab - lock) - 0.315 * rise + 0.879 * slam,
    turn: -0.473 * grab + 0.921 * turn - 0.21 * rise - 0.12 * slam,
    ahead: 0.146 * grab - 0.19 * rise + 0.151 * slam,
    foot: 0.116 * slam,
    right: v(-0.181 - 0.292 * turn, 1.229 + 0.825 * rise - 0.904 * slam, 0.896 - 0.47 * rise + 0.057 * slam),
    left: v(0.42 + 0.311 * lock - 0.174 * slam, 1.111 - 0.47 * rise + 0.151 * slam, 0.116 - 0.53 * slam),
    ready: ease(t, -1.159, -0.831) - ease(t, 0.472, 1.172),
  };
}
function invite(t, high) {
  const gather = ease(t, -1.21, -0.724);
  const spread = ease(t, -0.718, -0.296);
  const thrust = ease(t, -0.292, 0.01);
  const relax = ease(t, 0.31, 1.139);
  const hold = (1 - relax) * thrust;
  const raise = spread - thrust;
  const signed = high ? 1 : -1;
  return {
    crouch: 0.187 * (gather - spread) + 0.113 * hold,
    lean: 0.3 * (gather - spread) - 0.17 * raise + 0.245 * hold,
    turn: 0.31 * (gather - thrust) - 0.422 * hold,
    ahead: 0.085 * hold,
    foot: 0.088 * spread,
    right: v(
      -0.13 - 0.24 * raise,
      1.166 - 0.237 * (gather - spread) + 0.894 * raise + signed * 0.33 * hold,
      0.42 + 0.467 * hold,
    ),
    left: v(
      0.25 + 0.483 * raise,
      1.233 - 0.26 * (gather - spread) + 0.31 * raise - signed * 0.192 * hold,
      0.445 - 0.557 * hold,
    ),
    ready: gather - relax,
  };
}
function move(t, pose, rig) {
  const { stance, arm, leg, garment } = rig;
  const { crouch, lean, turn, ahead, right, left, ready, foot } = pose(t);
  const breath = 0.013 * Math.cos(4.38 * t);
  stance(
    0.941 - crouch + breath,
    0.127 + lean * ready,
    -0.241 + turn * ready,
    -0.19 + 0.37 * turn * ready,
    ahead * ready,
  );
  leg('l', v(0.249, 0.183, 0.264 + foot), 0);
  leg('r', v(-0.253, 0.184, -0.246), 0);
  for (const side of ['r', 'l']) {
    const sign = side === 'r' ? -1 : 1;
    const target = v(0.364 * sign, 0.947 + breath, 0.222).lerp(side === 'r' ? right : left, ready);
    arm(side, target, -0.473 - 0.816 * ready, -0.217 * sign);
  }
  garment.pose(t, 0.28 * ready, 0.217 * ready);
}
export function signals(casts, rig) {
  return {
    avatar: [(t) => move(t, punch, rig), -casts.avatar.hit, 1.297, 92],
    grapple: [(t) => move(t, lift, rig), -casts.grapple.hit, 1.254, 110],
    salute: [(t) => move(t, (x) => invite(x, true), rig), -1.239, 1.23, 68],
    command: [(t) => move(t, (x) => invite(x, false), rig), -1.239, 1.23, 68],
  };
}
