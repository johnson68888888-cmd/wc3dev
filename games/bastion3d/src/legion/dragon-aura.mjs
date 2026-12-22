// Breath, cinders and bile attached to the dragon and gaoler.
import { groundY } from '../world/heights.ts';
import { BILE, SOUL } from './aura-colors.mjs';
import { bell, ease, ink, lightHex, tones, vector } from './geometry.mjs';
import { fx } from './oak-fx.mjs';
import { noise } from './stage.mjs';

function dragonFire({
  wind,
  fury,
  P,
  t,
  duration,
  h,
  flame,
  trail,
  index,
  alive,
  rise,
  forward,
  count,
  phase,
  side,
  lick,
  root,
  solo,
}) {
  const back = wind.clone().normalize();
  const charge = 0.62 + 1.5 * fury;
  const heart = P('Core');
  const breathe = 0.5 + 0.5 * Math.sin(6.2832 * t * Math.round(duration * 0.42));
  for (let i = 0; i < 6; i++) {
    const p = P(`Eye${i}`);
    const r = h * (i < 2 ? 0.0125 : 0.0105);
    flame(p, r * 1.5, charge * 1.15, SOUL, [0.93, 0.77, 1], i + 2);
    trail(p, back, r, SOUL, charge, i * 1.9);
  }
  dragonSmoke(P, index, t, fury, h, breathe, alive, rise, forward, charge);
  for (let i = 0; i < 2; i++) fx.spark(P(`Neck${i}`), h * 0.052, (0.26 + 0.14 * breathe + 0.6 * fury) * alive, SOUL);
  flame(heart, h * 0.032, 0.55 + 0.45 * breathe + 1.6 * fury, SOUL, [0.9, 0.72, 1], 11);
  dragonScales(count, phase, h, heart, side, forward, charge, alive);
  dragonCinders(lick, P, h, fury, back, rise, alive);
  for (let i = 0; i < count(8); i++) {
    // Cold smoke pools round the claws.
    const u = phase(2.4, i * 3 + 9);
    const w = i * 2.399;
    const q = root.position
      .clone()
      .add(vector(Math.sin(w) * h * (0.18 + 0.22 * u), 0, Math.cos(w) * h * (0.18 + 0.22 * u)));
    q.y = groundY(q.x, q.z) + h * 0.03;
    fx.dust(q, h * (0.13 + 0.12 * u) * alive, i + 60, 0.2 + 0.8 * u, [0.05, 0.024, 0.088]);
  }
  if (solo)
    fx.light(heart.addScaledVector(forward, h * 0.1), lightHex.F06, (2.2 + 1.3 * breathe + 9 * fury) * alive, h * 0.95);
}

function dragonSmoke(P, index, t, fury, h, breathe, alive, rise, forward, charge) {
  for (let i = 0; i < 3; i++) {
    const p = P(`Maw${i}`);
    const hot = index === 3 ? bell(t, 0.12 + 0.092 * i, 0.35 + 0.092 * i, 0.42 + 0.092 * i, 0.56 + 0.092 * i) : fury;
    fx.spark(p, h * 0.06, (0.17 + 0.12 * breathe + 0.55 * hot) * alive, SOUL);
    rise(p, 4, h * 0.15, h * 0.042, 1.7, i * 19 + 6, (q, u, s, k) =>
      fx.vapour(
        q.addScaledVector(forward, h * 0.05 * u),
        s * (0.7 + 1.7 * u) * alive,
        i * 9 + k,
        0.2 + 0.8 * u,
        [0.105, 0.036, 0.18],
      ),
    );
    rise(p, 3, h * 0.13, h * 0.004, 1.2, i * 23 + 41, (q, u, s) =>
      fx.spark(q, s, 2.3 * charge * alive * (1 - u), SOUL, 1.6),
    );
  }
}

function dragonScales(count, phase, h, heart, side, forward, charge, alive) {
  for (let i = 0; i < count(9); i++) {
    // Motes sink into the crystal while it charges.
    const u = phase(1.3, i + 71);
    const w = i * 2.399;
    const r = h * 0.15 * (1 - u) * (0.6 + 0.6 * noise(i));
    fx.spark(
      heart
        .clone()
        .addScaledVector(side, Math.cos(w + u * 2) * r)
        .addScaledVector(forward, h * 0.03 + r * 0.35)
        .add(vector(0, Math.sin(w + u * 2) * r, 0)),
      h * 0.004,
      2.4 * charge * alive * Math.sin(Math.PI * u),
      SOUL,
      1.6,
    );
  }
}

function dragonCinders(lick, P, h, fury, back, rise, alive) {
  for (const [i, k] of ['Back0', 'Back1', 'Neck0', 'Neck1'].entries())
    lick(
      P(k),
      3,
      h * (0.13 + 0.05 * fury),
      h * 0.07,
      1.05,
      i * 9 + 70,
      ink([0.33, 0.075, 0.86], 0.62 + 0.7 * fury),
      back.clone().multiplyScalar(1.1),
    );
  for (const [i, k] of ['Back0', 'Back1', 'Tail'].entries())
    rise(P(k), 3, h * 0.17, h * 0.055, 2.4, i * 29 + 7, (q, u, s, n) =>
      fx.vapour(
        q.addScaledVector(back, h * 0.12 * u),
        s * (0.8 + 1.6 * u) * alive,
        i * 7 + n + 20,
        0.28 + 0.72 * u,
        [0.06, 0.028, 0.105],
      ),
    );
}

function prisonBile(P, phase, h, alive, fury, crowd, side, forward, drip, rise, duration, t, solo) {
  for (let i = 0; i < 6; i++) {
    const p = P(`Boil${i}`);
    const u = phase(2.1, i * 5 + 1);
    const swell = ease(u / 0.62) * (1 - ease((u - 0.66) / 0.07));
    const s = h * (0.021 + 0.012 * noise(i + 3)) * (0.35 + 0.65 * swell) * alive;
    fx.props.gob.push(p.x, p.y, p.z, s, s * 0.92, s, i * 1.3, i * 0.7, 0.304, 0.89);
    fx.spark(p, h * 0.03, (0.1 + 0.22 * swell + 0.2 * fury) * alive, tones.F08);
    bileBubble(u, crowd, i, p, side, h, forward, alive);
  }
  drip(P('Drip0'), 2, 1.15, h * 0.0165, BILE);
  drip(P('Drip0').addScaledVector(side, h * 0.03), 12, 1.6, h * 0.0115, BILE);
  drip(P('Drip1'), 5, 1.35, h * 0.015, BILE);
  drip(P('Drip1'), 16, 0.95, h * 0.008, BILE);
  drip(P('Maw'), 8, 1.7, h * 0.007, BILE);
  for (let i = 0; i < 3; i++)
    rise(P(`Crate${i}`), 4, h * 0.19, h * 0.06, 2.3, i * 31 + 3, (q, u, s, k) =>
      fx.dust(q, s * (1.0 + 2.4 * u) * alive, i * 11 + k, 0.2 + 0.8 * u, [0.115, 0.15, 0.03]),
    );
  const nest = P('Crate1');
  for (let i = 0; i < (crowd ? 4 : 13); i++) {
    const n = Math.max(1, Math.round(duration * (0.35 + 0.3 * noise(i + 5))));
    const w = 6.2832 * (t * n + noise(i));
    const r = h * (0.07 + 0.13 * noise(i + 9));
    const q = nest
      .clone()
      .addScaledVector(side, Math.sin(w) * r * 1.25)
      .addScaledVector(forward, Math.cos(w * (i % 2 ? 1 : 2) + i) * r)
      .add(vector(0, h * (0.02 + 0.12 * noise(i + 21)) + r * 0.35 * Math.sin(w * 2 + i), 0));
    fx.leaf(q, h * 0.0105 * alive, i * 3 + 1, w * 3 + i, 0.05, [0.012, 0.013, 0.01]);
  }
  fx.spark(P('Maw'), h * 0.05, (0.1 + 0.8 * fury) * alive, tones.F08);
  if (solo) fx.light(P('Boil0').addScaledVector(side, h * 0.06), lightHex.F08, (0.9 + 1.6 * fury) * alive, h * 0.6);
}

function bileBubble(u, crowd, i, p, side, h, forward, alive) {
  if (u > 0.66 && u < 0.98) {
    const v = (u - 0.66) / 0.32;
    for (let j = 0; j < (crowd ? 2 : 5); j++) {
      const w = j * 2.399 + i;
      const q = p
        .clone()
        .addScaledVector(side, Math.sin(w) * h * 0.055 * v)
        .addScaledVector(forward, h * (0.02 + 0.05 * noise(j + i)) * v);
      q.y += h * (0.075 * v - 0.17 * v * v) * (0.7 + 0.6 * noise(j));
      fx.drop(q, h * 0.0062 * (1 - v), v, BILE);
    }
    fx.vapour(
      p.clone().add(vector(0, h * 0.05 * v, 0)),
      h * 0.075 * (1 + v) * alive,
      i + 9,
      0.2 + 0.8 * v,
      [0.2, 0.29, 0.05],
    );
  }
}

export { dragonFire, prisonBile };
