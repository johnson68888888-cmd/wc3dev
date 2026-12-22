// Fire on the crown and blood pulsing along the matriarch’s blades.
import { EMBER, GOLD, GORE, SOOT } from './aura-colors.mjs';
import { ink, lightHex, mixV, vector } from './geometry.mjs';
import { curve, fx, ribbon } from './oak-fx.mjs';
import { noise } from './stage.mjs';

function crownFlames(fury, P, flame, h, lick, rise, alive, t, duration, beat, flick, crowd, solo) {
  const heat = 0.55 + 1.35 * fury;
  crownEyes(P, flame, h, heat, lick, fury, rise, alive);
  crownRays(P, t, duration, h, heat, alive);
  const throb = 0.35 + 0.65 * beat(0.62);
  for (let i = 0; i < 4; i++) {
    const p = P(`Seam${i}`);
    fx.spark(p, h * 0.052, 0.17 * alive * (throb + 2.2 * fury), EMBER);
    if (i < 3) ribbon(p, P(`Seam${i + 1}`), h * 0.0085, ink(EMBER, (0.55 * throb + 1.25 * fury) * alive), 0.2, 0.2);
    rise(p, 2, h * 0.1, h * 0.0034, 1.4, i * 11 + 61, (q, u, s) =>
      fx.spark(q, s, 2.0 * heat * alive * (1 - u), EMBER, 1.4),
    );
  }
  fx.spark(P('Visor'), h * 0.034, (0.42 + 0.9 * fury) * alive * flick(9, 3), EMBER);
  for (let i = 0; i < (crowd ? 2 : 6); i++) {
    const p = P(`Head${i}`);
    flame(p, h * 0.019, (i ? 0.7 : 1) * heat, EMBER, [1, 0.76, 0.36], i + 20);
    lick(p, 2, h * (0.085 + 0.075 * fury), h * 0.05, 0.7, i * 5 + 50, ink(EMBER, 0.55 + 0.75 * fury));
    rise(p, 4, h * 0.15, h * 0.0045 * (1 + 0.8 * fury), 1.05, i * 19 + 80, (q, u, s) =>
      fx.spark(q, s, 2.7 * heat * alive * (1 - u * u), u < 0.35 ? GOLD : EMBER, 1.6),
    );
    if (i % 2 === 0)
      rise(p, 2, h * 0.2, h * 0.046, 1.7, i * 23 + 90, (q, u, s, k) =>
        fx.dust(q, s * (0.8 + 2.2 * u) * alive, i * 7 + k + 3, 0.18 + 0.82 * u, SOOT),
      );
  }
  if (solo) fx.light(P('Rim0'), lightHex.F02, (2.6 + 9 * fury) * alive * flick(1, 5), h * 1.05);
}

function crownRays(P, t, duration, h, heat, alive) {
  for (let i = 0; i < 4; i++) {
    const from = P(`Rim${i}`);
    const to = P(i < 2 ? `Sun${i ? 1 : 0}` : `Sun${i === 2 ? 0 : 2}`);
    const w = 0.5 + 0.5 * Math.sin(6.2832 * (t * Math.round(duration * 0.8) + i * 0.31));
    ribbon(from, to, h * 0.012, ink(EMBER, (0.42 + 0.6 * w) * heat * alive), 0.55, 0.05);
  }
}

function crownEyes(P, flame, h, heat, lick, fury, rise, alive) {
  for (let i = 0; i < 5; i++) {
    const p = P(`Sun${i}`);
    const far = i < 3 ? 1 : 0.8;
    flame(p, h * 0.024 * far, heat * 1.05, EMBER, [1, 0.8, 0.42], i);
    lick(
      p,
      2,
      h * (i < 3 ? 0.105 : 0.075) * (1 + 0.45 * fury),
      h * 0.05,
      0.85,
      i * 7 + 3,
      ink(EMBER, 0.62 + 0.7 * fury),
    );
    rise(p, 5, h * 0.155, h * 0.0042 * (1 + fury), 1.25, i * 13 + 2, (q, u, s) =>
      fx.spark(
        q,
        s * (1.3 - u * 0.6),
        2.6 * heat * alive * Math.sin(Math.PI * Math.min(1, u * 1.25)),
        u < 0.3 ? GOLD : EMBER,
        1.5,
      ),
    );
    rise(p, 2, h * 0.17, h * 0.04, 1.9, i * 17 + 5, (q, u, s, k) =>
      fx.dust(q, s * (1.1 + 2.7 * u) * alive, i * 5 + k, 0.16 + 0.84 * u, SOOT),
    );
  }
}

function weaverPulse(beat, P, fury, flame, h, t, duration, alive, drip, crowd, forward, side, rise, solo) {
  const pulse = beat(0.85);
  const core = P('Core');
  const gain = 0.36 + 0.95 * pulse + 0.85 * fury;
  flame(core, h * 0.03, gain, [1, 0.045, 0.075], [1, 0.55, 0.46], 3);
  for (let i = 0; i < 3; i++) {
    const run = Math.exp(-1 * ((((t * Math.max(1, Math.round(duration * 0.85))) % 1) - 0.14 - i * 0.09) / 0.1) ** 2);
    ribbon(
      P(`Seam${i}`),
      P(`Seam${i + 1}`),
      h * 0.0095,
      ink([1, 0.05, 0.07], (0.4 + 1.7 * run + 0.55 * fury) * alive),
      0.2,
      0.2,
    );
  }
  for (let i = 0; i < 3; i++)
    flame(P(`Crown${i}`), h * 0.0125, 0.5 + 0.9 * fury, [1, 0.07, 0.09], [1, 0.6, 0.5], i + 5);
  weaverArms(P, drip, h, crowd, fury, t, duration, forward, alive);
  drip(P('Sac'), 21, 1.15, h * 0.0165, GORE);
  drip(P('Seam3'), 24, 1.6, h * 0.012, GORE);
  drip(P('Sac').addScaledVector(side, h * 0.05), 27, 0.95, h * 0.011, GORE);
  rise(P('Sac'), 8, h * 0.13, h * 0.085, 2.2, 31, (q, u, s, k) =>
    fx.dust(
      q
        .addScaledVector(side, (noise(k + 4) - 0.5) * h * 0.52)
        .addScaledVector(forward, (noise(k + 14) - 0.5) * h * 0.4)
        .add(vector(0, -h * 0.12, 0)),
      s * (1.2 + 1.6 * u) * alive,
      k + 40,
      0.22 + 0.78 * u,
      [0.15, 0.012, 0.02],
    ),
  );
  rise(core, 6, h * 0.12, h * 0.004, 1.6, 51, (q, u, s) =>
    fx.spark(q, s, (1.2 + 2.2 * fury) * alive * (1 - u), [1, 0.07, 0.08], 1.5),
  );
  if (solo) fx.light(core, lightHex.F04, (1.0 + 1.7 * pulse + 0.8 * fury) * alive, h * 0.55);
}

function weaverArms(P, drip, h, crowd, fury, t, duration, forward, alive) {
  for (let i = 0; i < 2; i++) {
    const blade = P(`Blade${i}`);
    const tip = P(`Tip${i}`);
    const rag = P(`Rag${i}`);
    const crown = P(`Crown${i + 1}`);
    drip(tip, i + 1, 1.45, h * 0.0135, GORE);
    drip(tip, i + 7, 1.05, h * 0.0095, GORE);
    drip(rag, i + 3, 1.7, h * 0.009, GORE);
    drip(rag, i + 13, 1.25, h * 0.007, GORE);
    for (let j = 0; j < (crowd ? 1 : 3); j++) {
      const to = j === 1 ? rag : crown;
      const sag = h * (0.028 + 0.022 * j) * (1 - 0.7 * fury);
      const sway = h * 0.012 * Math.sin(6.2832 * (t * Math.round(duration * 0.6) + j * 0.37 + i * 0.5));
      curve(
        (u) => {
          const q = mixV(blade, to, u);
          const k = Math.sin(Math.PI * u);
          q.y -= sag * k;
          return q.addScaledVector(forward, (sway - j * h * 0.01) * k);
        },
        0,
        1,
        crowd ? 3 : 8,
        h * 0.0026,
        ink([1, 0.16, 0.15], (0.34 + 0.55 * fury) * alive),
        0,
        0.35,
      );
    }
  }
}

export { crownFlames, weaverPulse };
