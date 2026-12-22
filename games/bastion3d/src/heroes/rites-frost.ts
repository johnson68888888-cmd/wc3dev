// The frost knight: ice that breaks out of the ground from the middle to the rim, stands, and shatters; graves that
// open.
import { FROST_RITE, RITE_BLOW } from '../data/hero-rites.ts';
import { dice } from '../fx/cards.ts';
import { throwRock } from '../fx/thrown.ts';
import { crossed, DUST, type HeroStage, MIST, type Rite, upthrust } from './hero-stage.ts';
import { fxIceShards, fxIceSpike } from './lich-ice-fx.ts';

/** Ring `k` of spikes: bigger and leaning further out towards the rim, no two alike. */
function spikes(s: HeroStage, c: Rite, k: number, n: number): void {
  const share = k / (FROST_RITE.rings.length - 1);
  const count = k ? Math.max(3, Math.round(n * c.power)) : 1;
  for (let i = 0; i < count; i++) {
    const id = i + k * 17 + c.seed;
    const turn = ((i + 0.8 * dice(id, 81)) / count) * Math.PI * 2 + k;
    const d = k ? c.r * (0.93 * share + 0.1 * (dice(id, 82) - 0.6)) : 0;
    const big = k ? 0.5 + 0.5 * share + 0.75 * dice(id, 83) ** 3 : 1.7;
    const p = s.at(Math.sin(turn) * d, Math.cos(turn) * d);
    const life = FROST_RITE.shatter - c.t + 0.12 * dice(id, 84);
    fxIceSpike(p.x, p.z, turn + c.yaw, 0.25 + 0.5 * share, big * (0.72 + 0.28 * c.power), life, k ? i : 0);
  }
}

export function drawFrost(s: HeroStage, c: Rite): void {
  const F = FROST_RITE;
  const { r, power } = c;
  if (c.was < F.spread) s.mark(0, 0, 0, r * Math.min(1, 0.2 + c.t / F.spread), 0, 0.95, 1);
  for (const [k, n] of F.rings.entries()) if (crossed(c, (k / (F.rings.length - 1)) * F.spread)) spikes(s, c, k, n);
  if (crossed(c, 0.02)) fxIceShards(c.x, s.at(0, 0).y + 0.5, c.z, Math.round(26 * power), r * 1.5, 4.4);
  if (crossed(c, F.shatter))
    for (let i = 0; i < 7; i++) {
      const p = s.at(Math.sin(i * 2.4) * r * 0.72, Math.cos(i * 2.4) * r * 0.72);
      fxIceShards(p.x, p.y + 0.5, p.z, Math.round(6 * power), 2.6, 2.2);
    }
  throwRock(s, 0, 0, c.t, Math.round(12 * power), 0.28, r, c.seed, 0);
  s.dustRing(c.t, r * 1.1, Math.round(26 * power), 1.7, c.seed, MIST, 1.3);
}

/** A ghoul's grave breaks open: the sod splits, clods fly, cold comes out. */
export function drawGrave(s: HeroStage, c: Rite): void {
  const at = RITE_BLOW.grave.at;
  const a = c.t - at;
  if (a <= 0) return;
  if (crossed(c, at)) {
    s.mark(0, 0, 0, 1.15, 0.6, 0);
    s.mark(0, 0, 0.7, 1.7, 0, 0.75);
  }
  for (let i = 0; i < 5; i++) {
    const turn = (i / 5) * Math.PI * 2 + dice(i, c.seed);
    const up = upthrust(a - 0.03 * i, 0.1) * (1 - Math.max(0, a - 1.45) * 1.7);
    if (up <= 0) continue;
    const p = s.at(Math.sin(turn) * 1.05, Math.cos(turn) * 1.05);
    const size = 1.05 + 0.45 * dice(i, c.seed + 1);
    s.sod.push(
      p.x,
      p.y - 0.4 + up * 0.62,
      p.z,
      size,
      size,
      size,
      turn,
      0.75 * up,
      0.35 * (dice(i, c.seed + 2) - 0.5),
      0,
    );
  }
  s.crown(a, 0.5, 1.7, 5, c.seed);
  throwRock(s, 0, 0, a, 12, 0.3, 2.8, c.seed, 0);
  s.dustRing(a, 1.7, 9, 1, c.seed, DUST);
}
