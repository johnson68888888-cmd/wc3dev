// Projectile hits and lingering venom, webs and soul effects.
import { ease, ink, mixV, vector } from './geometry.mjs';
import { curve, debris, fx, halo, net, ribbon, spray } from './oak-fx.mjs';
import { noise } from './stage.mjs';

function shotBurst({
  age,
  t,
  target,
  r,
  color,
  shine,
  gas,
  venom,
  forward,
  spider,
  cast,
  solo,
  ghost,
  start,
  side,
  stitch,
  wail,
  atFloor,
}) {
  if (age >= 0) {
    const decay = ease((1 - t) / 0.122);
    const flash = Math.exp(-age * 7.5);
    const at = target.clone();
    halo(at, r, color, 2.223 * flash);
    shine(at, flash * 13, r);
    if (gas) {
      venom(at, age, r, decay);
      spray(at, age / 0.482, forward, r * 1.51, color, 3, 'venom', 51);
      debris(at, r * 0.8, age, 37, 0.87, false);
    } else if (spider) {
      spiderBurst(cast, t, age, at, decay, solo, color, r, forward);
    } else if (ghost) {
      ghostBurst(solo, age, at, start, t, side, decay, color);
    } else {
      stitchBurst(at, age, forward, r, color, stitch, cast, side, decay, wail, atFloor);
    }
  }
}

function spiderBurst(cast, t, age, at, decay, solo, color, r, forward) {
  if (cast) {
    net.clear();
    net.bite(t, age, at);
    net.draw(fx, t, 1.64 * decay);
    const radius = ease(age / 0.21) * 2.436;
    for (let i = 0; i < (solo ? 12 : 7); i++) {
      const a = i * 2.399;
      const p = at.clone().add(vector(Math.cos(a) * radius, 0.01, Math.sin(a) * radius));
      const top = at
        .clone()
        .add(
          vector(0.31 * Math.cos(a * 2), decay * (0.73 + noise(i) * 1.59) * ease(age / 0.175), 0.31 * Math.sin(a * 2)),
        );
      curve(
        (f) => {
          const k = mixV(p, top, f);
          k.y -= 0.215 * Math.sin(Math.PI * f);
          return k;
        },
        0,
        1,
        solo ? 6 : 2,
        0.041,
        ink([1, 0.274, 0.22], 0.976 * decay),
        0,
        0.381,
      );
      fx.spark(p, 0.247, decay, color);
    }
  }
  fx.ground.strike(at.x, at.z, r * 0.72, 0.89, decay);
  spray(at, age / 0.54, forward, r * 1.05, color, 83, 'blood');
}

function ghostBurst(solo, age, at, start, t, side, decay, color) {
  for (let i = 0; i < (solo ? 25 : 8); i++) {
    const f = (noise(i) + age * 1.652) % 1;
    const p = mixV(at, start, f);
    const ang = i * 2.4 + t * 14;
    p.y += 0.56 * Math.sin(f * Math.PI) + 0.33 * Math.cos(ang);
    p.addScaledVector(side, (1 - f) * 0.623 * Math.sin(ang));
    fx.spark(p, 0.127, decay * 1.61, color, 1.45);
    fx.vapour(p, 0.66 * decay, i, 0.36 + 0.54 * f, [0.131, 0.421, 0.357]);
  }
}

function stitchBurst(at, age, forward, r, color, stitch, cast, side, decay, wail, atFloor) {
  spray(at, age / 0.402, forward, r * 1.58, color, 64, stitch ? 'blood' : 'hot', 38);
  if (stitch && cast) {
    for (let i = 0; i < 4; i++) {
      const dir = side.clone().multiplyScalar(i % 2 ? 1 : -1);
      dir.y = i < 2 ? 0.68 : -0.48;
      const p = at.clone().addScaledVector(dir, 0.736 * decay);
      const q = at.clone().addScaledVector(dir, -0.544 * decay);
      ribbon(p, q, 0.03, ink(color, 1.652 * decay));
    }
  }
  if (wail) debris(atFloor(at.clone()), r, age, 27, 0, false);
}

export { shotBurst };
