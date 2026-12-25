// The corrupted prelate's wave of fire, rolling over the ground.
import { sweep } from './elite-skills.mjs';
import { ease, ink, vector } from './geometry.mjs';
import { sheets } from './oak-fx.mjs';
import { BREATH } from './oak-sheet.mjs';
import { tongue } from './plume.mjs';
import { DEEP, FIRE, GOLD, gather, onGround, SMOKE } from './prelate-fire.mjs';
import { noise, sat } from './stage.mjs';
import { mark, puff, SCORCH } from './stamps.mjs';

/** The breaker's front at foot `p`: tongues torn up and thrown forward over a rolling root. */
function breaker(p, size, i, s, gain, { forward, side, solo }) {
  for (let k = 0; k < (solo ? 4 : 2); k++) {
    const life = (s * 3.1 + k * 0.27 + noise(i * 3 + k)) % 1;
    const tall = size * (0.75 + 0.75 * noise(i + k * 5)) * (0.45 + 0.75 * life);
    const drift = (noise(i * 5 + k) - 0.5) * size * 0.9;
    const path = (f) =>
      p
        .clone()
        .addScaledVector(side, drift + 0.16 * size * Math.sin(f * 5 + s * 12 + i + k))
        .addScaledVector(forward, size * (-0.75 + 0.35 * k * 0.5 + 0.35 * f + 1.05 * f * f * life))
        .add(vector(0, tall * Math.sin(1.95 * f), 0));
    const rgb = ink(k === 1 ? GOLD : k === 3 ? DEEP : FIRE, 1.05 * gain * Math.sin(Math.PI * (0.12 + 0.8 * life)));
    sheets.plume(
      BREATH,
      i * 2.3 + k * 1.7,
      0.08 + 0.5 * life,
      rgb,
      solo ? 9 : 5,
      path,
      (f) => size * (0.85 - 0.55 * f),
    );
  }
}

/** Fire that rolls over the ground as one ragged front and leaves flames where it has been. */
function firewave(c) {
  const { s, h, act, local, solo, blow, shine } = c;
  const { events } = act.cast;
  const first = events[0].time;
  gather(c, 0.2, first - 0.12);
  sweep(c, 0.4, 0.475, first, 0.5);
  blow('Focus', 0.47, first, h * 0.36, true, 'hot');
  const last = events[events.length - 1];
  const u = (s - first) / (last.time - first);
  if (u < 0) return;
  const front = events[0].x + (last.x - events[0].x) * Math.min(1, u);
  const dying = 1 - ease((u - 0.92) / 0.45);
  const n = solo ? 9 : 5;
  for (let i = 0; dying > 0 && i < n; i++) {
    const v = (i / (n - 1)) * 2 - 1;
    const foot = onGround(local(front - 0.55 * v * v, 0, v * last.r * 1.05));
    const size = h * (0.33 - 0.1 * Math.abs(v)) * (0.6 + 0.4 * ease(u * 3)) * (0.7 + 0.3 * dying);
    breaker(foot, size, i, s, dying, c);
    if (i % 2 === 0) shine(foot, 2.6 * dying, h * 0.25);
  }
  track(c, events[0], last);
}
/** What it has crossed goes on burning for a breath, low and broken, over a scorched track. */
function track({ s, h, local, solo, forward }, first, last) {
  const lanes = solo ? 30 : 12;
  const run = last.x - first.x;
  for (let i = 0; i < lanes; i++) {
    const x = first.x + (run * (i + noise(i))) / lanes;
    const since = s - first.time - ((x - first.x) / run) * (last.time - first.time);
    if (since <= 0) continue;
    const big = noise(i * 3 + 1) ** 2;
    const b = since / (0.35 + 0.55 * big);
    const p = onGround(local(x, 0, (noise(i * 7) - 0.5) * 2 * last.r));
    if (i % 3 === 0)
      mark(SCORCH, onGround(local(x, 0, 0)), last.r * 2.3, 1, 0.12 + 0.85 * sat(since), [1.5, 0.4, 0.09], i);
    const lean = forward.clone().multiplyScalar(0.9);
    const size = h * (0.1 + 0.3 * big);
    for (let k = 0; k < 2; k++)
      tongue(p, size * (1 - 0.35 * k), size * 0.95, b + 0.18 * k, i * 2.1 + k * 4, ink(k ? DEEP : FIRE, 0.9), lean);
    puff(p.clone().add(vector(0, 0.5, 0)), 1 + 1.2 * sat(b), i, (since - 0.1) / 1, SMOKE);
  }
}

export { firewave };
