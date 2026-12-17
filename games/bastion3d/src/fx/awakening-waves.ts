// Fixed slots for the three melee signatures. Reduced detail drops debris, never the travelling edge.

import { AWAKENING, WAVE, waveRadius } from '../data/awakening.ts';
import { HERO_KINDS, type HeroKind } from '../data/hero.ts';
import { detail } from '../render/render.ts';
import { groundY as floor } from '../world/heights.ts';
import { icicles, molten } from './awakening-ground.ts';
import { arch, clip, ember, hues, voidInk } from './awakening-ink.ts';
import { RITE as R } from './ritual-batch.ts';
import { ribbonPoint as pen } from './strike-batch.ts';

const { sin, cos, max, min } = Math;

const fall = (v: number): number => clip(1 - v);

export class ForgeWave {
  i = 0;
  x = 0;
  z = 0;
  yaw = 0;
  start = 0;
  born = 0;
  life = 0;
  seq = 0;
  crit = false;
  kind: HeroKind = 'iron';
  t = 0;
  rand(n: number): number {
    const f = sin(n * 71.719 + this.seq * 149.3 + this.i * 57.64) * 47519.32;
    return f - Math.floor(f);
  }
  front(d: number): number {
    return this.t - max(0, (d - this.start) / AWAKENING[this.kind].speed);
  }
  get r(): number {
    return AWAKENING[this.kind].r;
  }
  begin(x: number, z: number, yaw: number, start: number, code: number, time: number): void {
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.i = Math.abs(code);
    this.kind = HERO_KINDS[this.i];
    this.born = time;
    this.life = AWAKENING[this.kind].life;
    this.start = start;
    this.crit = code < 0;
    this.seq = Math.floor(time * 100);
  }
  draw(age: number): void {
    this.t = age;
    const r = waveRadius(this.kind, this.start, age);
    if (this.kind === 'blademaster') {
      bloodMoon(this, r);
      return;
    }
    const stride = detail.level >= 2 ? 3 : 1;
    impact(this);
    if (this.kind === 'iron') molten(this, r, stride);
    else icicles(this, r, stride);
    debris(this, stride);
  }
}
function bloodMoon(w: ForgeWave, r: number): void {
  const { x, z, yaw, t } = w;
  const half = WAVE.half;
  const bed = floor(x, z);
  const p = min(1, t / w.life);
  const rim = clip(1 - (p - 0.4) / 0.6);
  const gain = w.crit ? 1.14 : 1;
  R.reaper.stand(x, bed + 0.99, z, r, 1.06 + gain * 0.14, max(0.001, p), (w.seq % 11) * 0.19, yaw);
  for (let k = 0; k < 3; k++)
    for (let n = 0; n <= 76; n++) {
      const f = n / 76;
      const h = arch(f) ** 0.68;
      const ang = yaw + half * (f * 2 - 1);
      const u = sin(ang);
      const v = cos(ang);
      const y = bed + 0.99 + ((f - 0.5) * 1.21 + 0.13 * sin(5 * f) + 0.04) * 1.2;
      const q = sin(7 * f + t * 6.8 + k);
      const cut = k ? (k * 0.145 + 0.087 * q) * h : 0;
      const rad = r * (0.991 - cut);
      const b = (k ? 0.022 : 0.052) * gain * h;
      pen(
        !n,
        x + rad * u,
        y - 0.28 * cut + 0.068 * k * q,
        z + rad * v,
        b * u,
        0.72 * b,
        b * v,
        ember,
        h * rim * (k ? 0.55 * arch((f + 0.17 * k) * 3.7) : 0.84),
      );
    }

  moonSparks(w, r, bed, rim, p);
}
function moonSparks(w: ForgeWave, r: number, bed: number, rim: number, p: number): void {
  const { x, z, yaw } = w;
  const half = WAVE.half;
  const count = w.crit ? 42 : 26;
  for (let n = 0; n < count; n++) {
    const f = (n + 0.23) / count;
    const h = arch(f);
    const ang = yaw + half * (2 * f - 1);
    const u = sin(ang);
    const v = cos(ang);
    const l = 0.5 + 0.48 * cos(76.3 * n + w.seq);
    const rad = r * (0.961 - 0.38 * h * l);
    const height = bed + 0.98 + (f - 0.5) * 1.32 + 0.13 * sin(f * 5) + sin(n * 9.7) * (0.25 + p * 0.41);
    const cx = x + u * rad;
    const cz = z + v * rad;
    const ww = 0.043 * (0.31 + l) * h * rim;
    const a = n % 4 ? ember : voidInk;
    pen(true, cx - u * 0.23 - v * 0.12, height - 0.065, cz - v * 0.23 + u * 0.12, 0, 0, 0, a, 0.04);
    pen(false, cx, height, cz, -v * ww, ww, u * ww, a, rim * 0.87);
    pen(false, cx + u * 0.08, height + 0.045, cz + v * 0.08, 0, 0, 0, a, 0);
  }
}
function impact(w: ForgeWave): void {
  const { x, z, yaw, t } = w;
  const y = floor(x, z);
  const cold = w.kind === 'lichking';
  const flash = fall(t / 0.16) ** 2;
  const base = cold ? 2 : 0;
  const seed = 0.05 + 0.87 * w.rand(0);
  R.bed.stand(x, y + 0.11, z, w.r * 1.025, 1, max(0.001, t), base + seed, cold ? yaw : yaw + seed * 4);
  R.star.face(x, y + 0.63, z, 1.23 + flash, flash * 0.95, cold ? 4 : 0);
  // Localised contact plume and core that die away before the tinted dust.
  for (let n = 0; n < 5; n++) {
    const a = yaw + n * 2.4;
    const d = n * 0.088;
    const f = t / (cold ? 0.375 : 0.28) + 0.028 * n;
    if (f >= 1) continue;
    R.vapor.face(
      x + sin(a) * d,
      y + 0.18 + f * (0.42 + w.rand(n + 21)),
      z + cos(a) * d,
      0.98 + 0.6 * f,
      max(0.105, f),
      base + w.rand(n + 13) * 0.95,
    );
  }
}

function debris(w: ForgeWave, stride: number): void {
  const { x, z, yaw, t, i } = w;
  const cold = w.kind === 'lichking';
  const c = hues[i];
  // Short-lived incandescent chips or needles of rime.
  const count = cold ? 44 : 76;
  const base = cold ? 0.019 : 0.026;
  for (let j = 0; j < count; j += stride) {
    const b = w.rand(271 + j);
    const u = w.rand(191 + j);
    const ang = j * 2.4 + yaw;
    const life = 0.23 + u * 0.42;
    const age = t - 0.067 * b;
    if (age <= 0 || age > life) continue;
    const f = age / life;
    const d = 0.82 + 2.26 * b;
    const width = base * fall(f * 0.84);
    const ink = cold || b < 0.6 ? c : hues[0];
    for (let k = 0; k < 3; k++) {
      const q = max(0, f - (2 - k) * 0.103 * (1 - f));
      const len = 0.11 + d * q;
      const dx = x + sin(ang) * len;
      const dz = z + cos(ang) * len;
      const h = 0.11 + 0.94 * (1 - q) + q * (1 - q) * (1.14 + 3.8 * u);
      pen(
        k === 0,
        dx,
        floor(dx, dz) + h,
        dz,
        width * cos(ang),
        width * 0.73,
        -width * sin(ang),
        ink,
        fall(f) * chipAlpha[k],
      );
    }
  }
}

const chipAlpha = [0, 1, 0.17];
