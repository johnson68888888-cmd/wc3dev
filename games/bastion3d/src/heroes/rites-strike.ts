// The blows of a +10 weapon. They come every second, so each is one clean gesture that is gone before the next: slabs
// and seams of melt, a cut of blood, a cleft of ice, a burst of golden blades. Their fronts keep the sim's clock.
import * as T from 'three/webgpu';
import { AWAKENING, WAVE, waveRadius } from '../data/awakening.ts';
import { between } from '../data/cast-beat.ts';
import { RIFT_RITE } from '../data/hero-rites.ts';
import { dice } from '../fx/cards.ts';
import { throwRock, throwSparks } from '../fx/thrown.ts';
import { detail } from '../render/render.ts';
import { crossed, DUST, EDGE, flat, type HeroStage, MIST, type Rite } from './hero-stage.ts';
import { fxIceShards, fxIceSpike } from './lich-ice-fx.ts';
import { slabs } from './rites-iron.ts';

const from = new T.Vector3();
const way = new T.Vector3();
/** Loose pieces: fewer on the low presets. */
const some = (n: number): number => Math.ceil(detail.level >= 2 ? n * 0.4 : n);

/** 熔炉断层: the ground breaks from the hammer to the rim and shows the melt under it. */
export function drawRift(s: HeroStage, c: Rite): void {
  const { r, seed } = c;
  if (crossed(c, 0)) {
    s.mark(0, 0, 0, 0.75, 0.95, 0);
    for (let i = 0; i < 6; i++) {
      const turn = ((i + 0.6 * dice(i, seed)) / 6) * Math.PI * 2;
      const far = r * (0.6 + 0.35 * dice(i, seed + 1));
      for (let d = 0.6; d < far; d += 0.28) {
        const bend = turn + 0.24 * Math.sin(d * 2.1 + i);
        s.mark(Math.sin(bend) * d, Math.cos(bend) * d, 0, 0.32 - (0.16 * d) / far, 0.88, 0);
      }
    }
  }
  slabs(s, c, c.t, RIFT_RITE);
  throwRock(s, 0, 0, c.t, some(14), 0.36 * c.power, r * 1.2, seed);
  throwSparks(s, 0, 0, c.t, some(20), r * 1.3, seed);
  s.dustRing(c.t, r, some(11), 1.15, seed, DUST, 0.65);
}

/** 霜魂裂渊: a cleft of ice runs on from the sword, wider and taller towards its end. */
export function drawAbyss(s: HeroStage, c: Rite): void {
  const { r, seed, power } = c;
  const { speed } = AWAKENING.lichking;
  for (let k = 0; k < 6; k++) {
    const d = (k / 5) * r * 0.94;
    if (!crossed(c, d / speed)) continue;
    s.mark(0, d, 0, 0.6 + 0.13 * k, 0, 0.85);
    for (let i = 0; i < 2 + (k >> 1); i++) {
      const side = i % 2 ? 1 : -1;
      const off = side * (0.22 + 0.16 * k + 0.3 * i) * (0.7 + 0.6 * dice(i, seed + k));
      const p = s.at(off, d + 0.3 * (dice(i, seed + k + 9) - 0.5));
      const size = (0.42 + 0.09 * k + 0.24 * dice(i, seed + k + 4)) * power;
      fxIceSpike(p.x, p.z, c.yaw + side * 0.9, 0.3 + 0.2 * dice(i, seed), size, 0.72, i + (k % 2));
    }
  }
  if (crossed(c, 0)) fxIceShards(c.x, s.at(0, 0).y + 0.4, c.z, some(9), 4.6, 3.2);
  if (crossed(c, 0.5)) {
    const p = s.at(0, r * 0.7);
    fxIceShards(p.x, p.y + 0.5, p.z, some(9), 3, 2.2);
  }
  s.dustRing(c.t, r * 0.9, some(9), 1.15, seed, MIST, 0.7);
}

/** 血月断空: a thick crescent of blood drives out over the whole fan and leaves its edge in the ground. */
export function drawMoonCut(s: HeroStage, c: Rite): void {
  const { half } = WAVE;
  const r = waveRadius('blademaster', c.high, c.t);
  way.set(Math.cos(c.yaw), 0.1, -Math.sin(c.yaw)).normalize();
  flat.set(Math.sin(c.yaw), 0.08, Math.cos(c.yaw));
  for (let k = 0; k < 2; k++) {
    const rad = r * (1 - 0.2 * k);
    const p = s.at(-Math.sin(half) * rad, Math.cos(half) * rad);
    from.set(p.x, p.y + 0.72 - 0.22 * k, p.z);
    const wide = (k ? 0.5 : 1.25) * c.power * Math.min(1, 0.4 + c.t * 6);
    s.blades.push(
      from,
      way,
      flat,
      2 * rad * Math.sin(half),
      half * 2,
      wide,
      between(0.17 - 0.05 * k, 0.46, c.t),
      EDGE.blood,
    );
  }
  const reach = c.r * 0.93;
  const land = Math.max(0.03, (reach - c.high) / AWAKENING.blademaster.speed);
  const n = 15;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n - 0.5) * 2 * half * 0.92;
    const sin = Math.sin(a);
    const cos = Math.cos(a);
    if (crossed(c, land)) s.mark(sin * reach, cos * reach, 0, 0.36 * Math.cos((a / half) * 1.3), 0.72, 0);
    if (i % 2) continue;
    const p = s.at(sin * r * 0.94, cos * r * 0.94);
    s.dust(p.x, p.y + 0.3 + c.t * 0.7, p.z, 0.8 + c.t * 1.6, i, c.t / (0.5 + 0.3 * dice(i, c.seed)), DUST);
  }
  for (const a of [-0.7, 0, 0.7])
    throwRock(s, Math.sin(a) * reach, Math.cos(a) * reach, c.t - land, some(4), 0.24, 3, c.seed + a * 10);
}

/** 天穹裁决: an arrow of light bursts on its mark into blades that fly on past it. */
export function drawSunbolt(s: HeroStage, c: Rite): void {
  const age = between(0.03, 0.36, c.t);
  const on = 1.5 * (1 - Math.exp(-c.t * 12)) * c.power;
  for (let i = -1; i <= 1; i++) {
    const turn = c.yaw + i * 0.85;
    const sin = Math.sin(turn);
    const cos = Math.cos(turn);
    const long = (i ? 1.7 : 2.3) * c.power;
    const lean = i * 0.5 + 0.18;
    way.set(cos, lean, -sin).normalize();
    flat.set(sin, 0.1, cos);
    from.set(c.x + sin * on - (way.x * long) / 2, 0, c.z + cos * on - (way.z * long) / 2);
    from.y = s.at(0, 0).y + c.high - (way.y * long) / 2;
    s.blades.push(from, way, flat, long, 1.9, 0.62 * c.power, age, EDGE.sun);
  }
  throwSparks(s, 0, 0, c.t, some(12), 4.2 * c.power, c.seed);
  s.dustRing(c.t, 1.2 * c.power, some(5), 0.8, c.seed, [0.5, 0.39, 0.2], 0.5);
}
