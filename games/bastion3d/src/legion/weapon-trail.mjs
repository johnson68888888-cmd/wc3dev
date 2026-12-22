// Horde combat • weapon-trail
import { camera } from '../render/render.ts';
import { ease, ink, mixV, vector } from './geometry.mjs';
import { fx, halo, sheets } from './oak-fx.mjs';
import { SLASH } from './oak-sheet.mjs';
import { noise, sat } from './stage.mjs';

function edgeTiming(tip) {
  return (tag, from, to) => {
    const steps = 12;
    const gap = (to - from) / steps;
    const run = [];
    for (let i = 1; i <= steps; i++) run.push(tip(tag, from + i * gap).distanceTo(tip(tag, from + (i - 1) * gap)));
    const top = Math.max(...run) * 0.22;
    let i = steps;
    while (i > 1 && run[i - 1] < top) i--;
    return from + i * gap;
  };
}

function cutRibbon(side, color, solo, forward) {
  return (p, age, r, lean, offset, seed) => {
    const u = age / 0.2;
    if (u < 0 || u >= 1) return;
    const up = vector(0, 1, 0).addScaledVector(side, lean).normalize();
    const flat = side.clone().addScaledVector(up, -side.dot(up)).normalize();
    sheets.strip(SLASH, seed, ease(u) * 0.95, ink(color, 1.25), solo ? 12 : 5, (f) => {
      const q = p
        .clone()
        .addScaledVector(up, r * (1 - ease(u * 3) * 2 * (1 - f) - f * 0) * 0.62)
        .addScaledVector(flat, offset * r)
        .addScaledVector(forward, r * 0.3 * Math.sin(Math.PI * f));
      const w = r * 0.13 * Math.sin(Math.PI * Math.min(1, 0.12 + f * 0.88));
      return [q.clone().addScaledVector(flat, -w), q.addScaledVector(flat, w)];
    });
  };
}

function makeTip(t, pathsNow, local) {
  return (name, u = t) => {
    const keys = pathsNow[name];
    const i = sat(u) * 200;
    const n = Math.min(199, Math.floor(i));
    const f = i - n;
    const a = 3 * Math.max(0, n - 1);
    const b = 3 * n;
    const c = b + 3;
    const d = 3 * Math.min(200, n + 2);
    const at = (k) =>
      keys[b + k] +
      0.5 *
        f *
        (keys[c + k] -
          keys[a + k] +
          f *
            (2 * keys[a + k] -
              5 * keys[b + k] +
              4 * keys[c + k] -
              keys[d + k] +
              f * (3 * (keys[b + k] - keys[c + k]) + keys[d + k] - keys[a + k])));
    return local(at(0), at(1), at(2));
  };
}

function warmGrip(color, solo, t, side, forward) {
  return (p, gain, r, co = color) => {
    if (gain <= 0.005) return;
    halo(p, r, co, gain);
    for (let i = 0; i < (solo ? 15 : 5); i++) {
      const f = (i * 0.618 + t * 3.33) % 1;
      const ang = i * 2.4 + t * 10;
      const rad = (1 - f) * r * 0.71;
      const point = p
        .clone()
        .addScaledVector(side, rad * Math.cos(ang))
        .addScaledVector(forward, 0.33 * rad * Math.sin(ang * 1.5));
      point.y += rad * Math.sin(ang);
      fx.spark(point, (0.018 + 0.061 * noise(i + 6)) * r, 1.72 * gain * Math.sin(f * Math.PI), co, 1.6);
    }
  };
}

function makeEdge(color, t, arrival, solo, tip, cast, id) {
  return (tag, hit, len, width, co = color, hold = null, after = 0.012) => {
    const stop = hold || t < hit - 0.115 ? hit + after : arrival(tag, hit - 0.115, hit + after);
    const to = Math.min(stop, t);
    const from = Math.max(hit - 0.115, t - len);
    const fade = sat((t - to) / (len * 0.85));
    if (from >= to || fade >= 1) return;
    const count = solo ? 30 : 10;
    const outs = [];
    if (!hold) {
      // The bare sweep turns to face the camera, so a straight punch shows as a broad smear and not as a wire.
      // Keep the ribbon outside the arc to avoid twists on vertical strikes.
      arcNormal(count, tip, tag, to, from, outs, width);
    }
    edgeSheet(tag, fade, co, cast, id, count, to, from, tip, hold, outs, width);
  };
}

function edgeSheet(tag, fade, co, cast, id, count, to, from, tip, hold, outs, width) {
  sheets.strip(
    SLASH,
    tag === 'Second' ? 7.3 : 2.1,
    fade,
    ink(co, (cast ? 1.05 : 0.8) * (id[0] === 'F' ? 1.1 : 1)),
    count,
    (f) => {
      const u = to - (to - from) * f;
      const p = tip(tag, u);
      // An armed blow sweeps the whole weapon head; a bare one sweeps the width of the fist, claw or jaw.
      if (hold) {
        const g = tip(hold, u);
        return [mixV(g, p, 0.38), mixV(g, p, 1.045)];
      }
      const out = outs[Math.round(f * count)];
      const w = width * (1 - 0.55 * f);
      return [p.clone().addScaledVector(out, -w * 1.2), p.addScaledVector(out, w)];
    },
  );
}

function arcNormal(count, tip, tag, to, from, outs, width) {
  const path = [];
  const mid = vector();
  for (let j = 0; j <= count; j++) {
    const p = tip(tag, to - ((to - from) * j) / count);
    path.push(p);
    mid.addScaledVector(p, 1 / (count + 1));
  }
  let sign = 0;
  for (let j = 0; j <= count; j++) {
    const u = to - ((to - from) * j) / count;
    const out = tip(tag, Math.min(to, u + 0.004))
      .sub(tip(tag, Math.max(0, u - 0.004)))
      .cross(camera.position.clone().sub(path[j]))
      .normalize();
    if (j && out.dot(outs[j - 1]) < 0) out.negate();
    sign += out.dot(path[j].clone().sub(mid)) + out.y * width * 0.15;
    outs.push(out);
  }
  if (sign < 0) for (const out of outs) out.negate();
}

export { cutRibbon, edgeTiming, makeEdge, makeTip, warmGrip };
