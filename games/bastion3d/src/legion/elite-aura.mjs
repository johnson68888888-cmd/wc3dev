// Persistent effects for the elite guard, hunter and siren.
import { EMBER, GORE, SOUL } from './aura-colors.mjs';
import { ink, vector } from './geometry.mjs';
import { curve, fx } from './oak-fx.mjs';
import { noise } from './stage.mjs';

function guardAura(P, wound, fury, flame, h, rise, alive, crowd, drip, lick, forward) {
  for (let i = 0; i < 4; i++) {
    const p = P(`Rivet${i}`);
    // the less life is left, the hotter the rivets
    const g = 0.42 + 0.9 * fury + 1.2 * wound;
    flame(p, h * 0.0125, g, EMBER, [1, 0.74, 0.4], i + 4);
    rise(p, 2, h * 0.13, h * 0.0042, 1.3, i * 7 + 4, (q, u, s) =>
      fx.spark(q, s, 1.9 * g * alive * (1 - u), EMBER, 1.5),
    );
  }
  for (let i = 0; i < (crowd ? 1 : 3); i++) drip(P(`Head${i}`), i * 3 + 1, 1.1 + 0.27 * i, h * 0.0125, GORE);
  for (let i = 0; i < 4; i++)
    lick(
      P(`Rivet${i}`),
      1,
      h * 0.055 * (1 + fury + 0.8 * wound),
      h * 0.028,
      0.8,
      i * 5 + 2,
      ink(EMBER, 0.45 + 0.6 * fury + 0.6 * wound),
    );
  fx.spark(P('Head0'), h * 0.05, 0.75 * fury * alive, EMBER);
  rise(P('Chest'), 2, h * 0.12, h * 0.05, 1.8, 71, (q, u, s, k) =>
    fx.vapour(
      q.addScaledVector(forward, h * 0.05),
      s * (0.7 + 1.6 * u) * alive,
      k + 4,
      0.35 + 0.65 * u,
      [0.15, 0.075, 0.055],
    ),
  );
}

function hunterAura(wind, P, flame, h, fury, trail, duration, t, crowd, forward, side, alive, drip) {
  const back = wind.clone().normalize();
  for (let i = 0; i < 4; i++) {
    const p = P(`Eye${i}`);
    flame(p, h * 0.0135, 0.75 + 1.1 * fury, [1, 0.045, 0.03], [1, 0.62, 0.45], i);
    trail(p, back, h * 0.0078, [1, 0.05, 0.035], 0.45 + 0.7 * fury, i * 2);
  }
  for (let i = 0; i < 2; i++) {
    const p = P(`Maw${i}`);
    const n = Math.max(1, Math.round(duration / 1.25));
    const u = (t * n + i * 0.46) % 1;
    for (let j = 0; j < (crowd ? 2 : 4); j++) {
      const v = u - j * 0.07;
      if (v < 0 || v > 0.72) continue;
      const q = p
        .clone()
        .addScaledVector(forward, h * (0.075 + 0.23 * v))
        .addScaledVector(side, h * 0.035 * (noise(j + i * 4) - 0.5));
      q.y += h * (-0.03 + 0.12 * v * v);
      fx.dust(q, h * (0.022 + 0.105 * v) * alive, i * 5 + j, 0.4 + 0.85 * v, [0.105, 0.07, 0.066]);
    }
    drip(p, i * 4 + 2, 1.25 + 0.3 * i, h * 0.0095, GORE);
    drip(p.clone().addScaledVector(side, h * 0.022), i * 4 + 9, 0.95 + 0.2 * i, h * 0.0068, [0.24, 0.055, 0.05]);
    fx.spark(p, h * 0.06, 0.55 * fury * alive, [1, 0.05, 0.035]);
  }
}

function sirenAura(wind, t, duration, P, flame, h, fury, trail, alive, flick, rise, lick, crowd, side, forward) {
  const back = wind.clone().normalize();
  const hum = 0.5 + 0.5 * Math.sin(6.2832 * t * Math.round(duration * 0.55));
  const gem = P('Gem');
  flame(gem, h * 0.019, 0.65 + 0.4 * hum + 1.7 * fury, SOUL, [0.95, 0.74, 1], 3);
  for (let i = 0; i < 2; i++) {
    const p = P(`Eye${i}`);
    flame(p, h * 0.0085, 0.8 + 1.2 * fury, SOUL, [0.95, 0.8, 1], i + 7);
    trail(p, back, h * 0.0062, SOUL, 0.6 + 0.9 * fury, i * 2.3);
    fx.spark(P(`Collar${i}`), h * 0.022, (0.35 + 0.9 * fury) * alive * flick(i, 4), SOUL);
    const palm = P(`Palm${i}`);
    fx.spark(palm, h * 0.034, (0.22 + 0.9 * fury) * alive, SOUL);
    rise(palm, 3, h * 0.12, h * 0.004, 1.2, i * 13 + 3, (q, u, s) =>
      fx.spark(q, s, (1.5 + 1.8 * fury) * alive * (1 - u), SOUL, 1.5),
    );
  }
  for (let i = 0; i < 4; i++)
    lick(
      P(`Hem${i}`),
      2,
      h * 0.085 * (1 + 0.6 * fury),
      h * 0.045,
      1.1,
      i * 7 + 30,
      ink([0.42, 0.11, 0.95], 0.5 + 0.6 * fury),
    );
  for (let i = 0; i < 4; i++)
    rise(P(`Hem${i}`), 3, h * 0.17, h * 0.052, 2.1, i * 17 + 4, (q, u, s, k) =>
      fx.vapour(q, s * (0.8 + 1.7 * u) * alive, i * 6 + k, 0.3 + 0.7 * u, [0.09, 0.036, 0.15]),
    );
  for (let j = 0; j < (crowd ? 1 : 3); j++) {
    // Loose threads of sound circle the throat, always broken.
    const n = Math.round(duration * 0.5) || 1;
    const w0 = 6.2832 * (t * n + j * 0.37);
    const r = h * (0.105 + 0.032 * j + 0.05 * fury);
    curve(
      (u) => {
        const w = w0 + u * 1.7;
        return gem
          .clone()
          .addScaledVector(side, Math.cos(w) * r)
          .addScaledVector(forward, Math.sin(w) * r * 0.8)
          .add(vector(0, h * (0.02 * j - 0.01 + 0.016 * Math.sin(w * 3 + j)), 0));
      },
      0,
      1,
      crowd ? 4 : 10,
      h * 0.004,
      ink(SOUL, (0.75 - 0.16 * j + 1.2 * fury) * alive),
      0,
      0.95,
    );
  }
}

export { guardAura, hunterAura, sirenAura };
