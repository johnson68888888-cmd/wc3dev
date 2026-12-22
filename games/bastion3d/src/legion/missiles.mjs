// Projectile trails from release until impact.
import { ease, ink, vector } from './geometry.mjs';
import { curve, fx, halo, ribbon, sheets } from './oak-fx.mjs';
import { BREATH, WAVE } from './oak-sheet.mjs';
import { noise, sat } from './stage.mjs';

function shotFlight({
  dt,
  spider,
  cast,
  curveAt,
  gas,
  wail,
  solo,
  stitch,
  color,
  t,
  side,
  forward,
  target,
  origin,
  ghost,
  shine,
  r,
}) {
  if (dt >= 0 && dt < 1.11) {
    const n = spider && cast ? 2 : 1;
    for (let j = 0; j < n; j++) {
      const { tail, end, u, power, q } = tailLight(dt, curveAt, j, spider, gas, cast, wail, solo, stitch, color);
      projectileEffect(
        spider,
        solo,
        curveAt,
        j,
        t,
        side,
        tail,
        end,
        u,
        gas,
        power,
        q,
        dt,
        wail,
        cast,
        color,
        forward,
        stitch,
        target,
        origin,
        ghost,
      );
      projectileGlow(gas, wail, q, spider, ghost, power, color, u);
      shine(q, u * 4.67, r * 0.569);
    }
  }
}

function projectileEffect(
  spider,
  solo,
  curveAt,
  j,
  t,
  side,
  tail,
  end,
  u,
  gas,
  power,
  q,
  dt,
  wail,
  cast,
  color,
  forward,
  stitch,
  target,
  origin,
  ghost,
) {
  if (spider) {
    spiderShot(solo, curveAt, j, t, side, tail, end, u);
  }
  if (gas) {
    gasShot(power, u, q, dt, t, curveAt, side);
  } else if (wail) {
    soundWaves(cast, dt, color, u, solo, curveAt, tail, end, power, side, forward, t);
  } else if (stitch) {
    stitchShot(target, origin, q, u, curveAt, dt, side, color);
  } else if (ghost) {
    ghostShot(t, curveAt, dt, u, color);
  }
}

function projectileGlow(gas, wail, q, spider, ghost, power, color, u) {
  if (!gas && !wail) halo(q, (spider ? 0.56 : ghost ? 0.74 : 0.38) * power, color, 1.84 * u);
}

function tailLight(dt, curveAt, j, spider, gas, cast, wail, solo, stitch, color) {
  const end = sat(dt);
  const q = curveAt(end, j);
  const tail = tailLength(dt, spider, gas);
  const u = 1 - ease((dt - 0.98) / 0.12);
  const power = cast ? 1.04 : 0.67;
  if (!wail)
    curve(
      (f) => curveAt(f, j),
      tail,
      end,
      solo ? 17 : 5,
      (spider ? 0.067 : gas ? 0.144 : stitch ? 0.052 : 0.274) * power,
      ink(color, 1.25 * u),
    );
  return { tail, end, u, power, q };
}

function tailLength(dt, spider, gas) {
  return Math.max(0, dt - (spider ? 0.93 : gas ? 0.27 : 0.36));
}

function spiderShot(solo, curveAt, j, t, side, tail, end, u) {
  for (let i = 0; i < (solo ? 3 : 1); i++)
    curve(
      (f) => {
        const y = curveAt(f, j);
        const a = f * 21 - i * 2.094 + t * 19;
        const width = 0.105 * Math.sin(f * Math.PI);
        y.addScaledVector(side, Math.sin(a) * width);
        y.y += Math.cos(a) * width;
        return y;
      },
      tail,
      end,
      solo ? 16 : 4,
      0.037,
      ink([1, 0.585, 0.49], u * 0.899),
      0,
      0.5,
    );
}

function gasShot(power, u, q, dt, t, curveAt, side) {
  const s = 0.476 * power * u;
  fx.props.gob.push(q.x, q.y - 0.144, q.z, s, s * 0.92, s, 12 * dt, 6 * dt, 0.304, 0.89);
  for (let i = 0; i < 11; i++) {
    const f = (i * 0.618 + t * 9) % 1;
    const p = curveAt(sat(dt - f * 0.209));
    p.y -= f * f * 0.461;
    p.addScaledVector(side, Math.sin(i * 7) * f * 0.282);
    fx.drop(p, (1 - f) * 0.073 * u, f, [0.26, 0.356, 0.024]);
    fx.vapour(p, 0.314 + 0.276 * f, i + 62, f, [0.174, 0.216, 0.041]);
  }
}

function soundWaves(cast, dt, color, u, solo, curveAt, tail, end, power, side, forward, t) {
  const waves = cast ? 4 : 2;
  if (dt < 1)
    sheets.plume(
      BREATH,
      3.3,
      0.38 + 0.4 * sat(dt),
      ink(color, 0.55 * u),
      solo ? 14 : 5,
      (f) => curveAt(tail + (end - tail) * f),
      (f) => (0.1 + 0.62 * (tail + (end - tail) * f)) * power,
    );
  for (let k = 0; k < waves; k++) {
    const f = dt - 0.115 * k;
    if (f < 0 || f > 1.086) continue;
    const p = curveAt(sat(f));
    const size = (0.3 + sat(f) * 1.45) * power * (1 - 0.07 * k);
    const dim = (1 - 0.17 * k) * u;
    const start = Math.PI * 0.5 + 0.3 * (noise(k * 3 + 1) - 0.5);
    const arc = 2.05 - 0.16 * k;
    const bow = (w, rho, back) =>
      p
        .clone()
        .addScaledVector(side, rho * Math.cos(w))
        .add(vector(0, rho * Math.sin(w) * 0.92, 0))
        .addScaledVector(forward, back);
    // Two skins of one front: the sharp outer bow and a shorter, fainter echo hugging its inside.
    for (let j = 0; j < 2; j++) {
      const wide = size * (1 - 0.26 * j);
      sheets.strip(
        WAVE,
        k * 2.3 + j * 5.1,
        1 - dim * (1 - 0.45 * j),
        ink(color, 1.35 - 0.4 * j),
        solo ? 26 : 8,
        (d) => {
          const w = start + arc * (1 - 0.3 * j) * (2 * d - 1);
          const wob = 1 + 0.022 * Math.sin(w * 4 + k * 2 + t * 30);
          return [bow(w, wide * 0.58 * wob, -size * (0.95 + 0.2 * j)), bow(w, wide * wob, -size * 0.12 * j)];
        },
      );
    }
    wailMist(solo, k, p, side, size, dim, color);
  }
}

function wailMist(solo, k, p, side, size, dim, color) {
  if (solo)
    for (let i = 0; i < 9; i++) {
      const w = noise(i + k * 11) * 6.283;
      const q = p
        .clone()
        .addScaledVector(side, size * 0.9 * Math.cos(w))
        .add(vector(0, size * 0.82 * Math.sin(w), 0));
      fx.vapour(q, size * (0.34 + 0.34 * noise(i)), i + 0.33, 0.18 + 0.5 * noise(i + 9), [0.13, 0.055, 0.21]);
      if (i % 3 === 0) fx.spark(q, 0.045 * size, dim * 1.6, color);
    }
}

function stitchShot(target, origin, q, u, curveAt, dt, side, color) {
  const dir = target.clone().sub(origin).normalize();
  ribbon(q.clone().addScaledVector(dir, -0.87), q, 0.047, ink([1, 0.739, 0.73], u * 2.24), 0.44, 0);
  for (let i = 0; i < 6; i++) {
    const l = curveAt(sat(dt - i * 0.04)).addScaledVector(side, 0.23 * Math.sin(2 * i));
    fx.spark(l, 0.081, u * 1.16, color, 1.7);
  }
}

function ghostShot(t, curveAt, dt, u, color) {
  for (let i = 0; i < 21; i++) {
    const f = (i * 0.618 + t * 7) % 1;
    const p = curveAt(sat(dt - f * 0.383), i % 3);
    p.y += f * 0.256;
    fx.vapour(p, 0.42 + 0.47 * f, i, f, [0.077, 0.329, 0.24]);
    fx.spark(p, 0.11, u, color);
  }
}

export { shotFlight };
