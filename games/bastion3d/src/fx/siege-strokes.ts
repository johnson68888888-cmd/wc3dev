// The king's warning geometry reads the sim clock. Bursts stay at the event position after a kill or knockback.
import { TAU } from '@wc3dev/core';
import { thumpAt } from '../audio/sound-at.ts';
import { bossIndex } from '../boss/boss.ts';
import { slamPoint } from '../boss/boss-echo.ts';
import { BOSS } from '../boss/boss-state.ts';
import { BOSS_PHASE as BP, BOSS_DEF as D, RANK_BURST, ZRANK } from '../data/zombies.ts';
import { inView } from '../render/in-view.ts';
import { E } from '../sim/events.ts';
import { groundY } from '../world/heights.ts';
import { zHiddenByFog } from '../world/vision.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { fxDebris, fxFlash, onFxStep } from './fx.ts';
import { hitstopTrigger } from './hitstop.ts';
import { fxSparks } from './particles.ts';
import { band, flushStrikes, type Ink, shard, talon } from './strike-batch.ts';

const fire = [4.9, 0.38, 0.028] as const;
const ember = [2.2, 0.046, 0.009] as const;
const violet = [1.6, 0.1, 4.3] as const;
const ice = [0.036, 2.8, 1.35] as const;
const scarlet = [4.1, 0.04, 0.14] as const;
const K = { slam: E.bossImpact, nova: E.bossNova, echo: E.bossEcho } as const;
const slots = Array.from({ length: 36 }, () => ({ x: 0, z: 0, yaw: 0, scale: 1, kind: 0, age: 0, life: 0 }));
type Strike = (typeof slots)[number];
let next = 0;
let major = 0;
export function clearStrikes(): void {
  for (const s of slots) s.life = 0;
  flushStrikes();
}

/** Four reserved slots keep a mass of minor attacks from overwriting boss hits. */
export function strikeFx(kind: number, x: number, z: number, yaw = 0, scale = 1): void {
  if (!inView(x, z, BP.novaR)) return;
  const boss = kind === K.slam || kind === K.echo || kind === K.nova;
  const s = slots[boss ? major++ % 4 : 4 + (next++ % 32)];
  s.x = x;
  s.z = z;
  s.kind = kind;
  s.scale = scale;
  s.yaw = yaw;
  s.age = 0;
  s.life = kind === K.nova ? 1.12 : boss ? 0.72 : kind === ZRANK.elite ? 0.21 : 0.52;
  strikeAccent(kind, x, z, boss);
}
function strikeAccent(kind: number, x: number, z: number, boss: boolean): void {
  const y = groundY(x, z);
  if (boss) {
    hitstopTrigger(kind === K.nova ? 0.065 : kind === K.slam ? 0.049 : 0.028);
    if (kind === K.echo) thumpAt(x, z, 0.6);
    if (kind === K.nova) fxFlash(x, y + 2.4, z, 46, 0xab4dff);
  } else if (kind === ZRANK.champion) {
    thumpAt(x, z, 0.4);
    fxFlash(x, y + 1.3, z, 21, 0xc645ff);
  } else if (kind === ZRANK.ram) {
    fxDebris(x, z, 6, 4, 0.125);
    fxSparks(x, y + 0.4, 9, 4);
    thumpAt(x, z, 0.28);
  }
}

function warning(x: number, z: number, r: number, t: number, c: Ink): void {
  band(x, z, r, 0.067 + 0.065 * t, c, 0.45 + t * 0.45);
  for (let j = 0; j < 8; j++) {
    const a = (j * TAU) / 8;
    band(x, z, r * (0.71 + 0.27 * t), 0.14, c, 0.46 + t * 0.4, a + t * 0.97, 0.52);
    shard(x, z, a, r + 0.26, r - 0.31, 0.14, 0.14, 0.16, c, 0.77);
  }
}

function tell(): void {
  const i = bossIndex();
  if (i < 0 || Z.state[i] === ZSTATE.dying || zHiddenByFog(i) || !inView(Z.x[i], Z.z[i], BP.novaR + D.reach)) return;
  const bx = Z.x[i];
  const bz = Z.z[i];
  if (BOSS.phase === 3 && BOSS.novaCd > 0 && BOSS.novaCd <= 1.2)
    warning(bx, bz, BP.novaR, 1 - BOSS.novaCd / 1.2, violet);
  if (BOSS.chargeT > 0) {
    for (let j = -1; j <= 1; j += 2) {
      const a = Z.yaw[i];
      shard(bx + j * Math.cos(a), bz - j * Math.sin(a), a, 0.5, -3.7, 1.32, 0.16, 0.35, fire, 0.86);
    }
  }
  if (BOSS.act !== 'attack') return;
  const { x, z } = slamPoint(i);
  if (BOSS.t < D.impactAt) warning(x, z, D.impactR, BOSS.t / D.impactAt, ember);
  else if (BOSS.phase >= 2 && BOSS.t < BP.echoAt) {
    const f = (BOSS.t - D.impactAt) / (BP.echoAt - D.impactAt);
    band(x, z, D.impactR, 0.09, ember, 0.84);
    warning(x, z, BP.echoR, f, fire);
  }
}

function crown(s: Strike, t: number): void {
  const nova = s.kind === K.nova;
  const echo = s.kind === K.echo;
  const c = nova ? violet : fire;
  const r = nova ? BP.novaR : echo ? BP.echoR : D.impactR;
  const count = nova ? 28 : 16;
  const height = nova ? 4.6 : echo ? 1.8 : 2.9;
  const f = 1 - t;
  const inner = echo ? D.impactR : 0;
  const size = inner + (r - inner) * (1 - f ** 6);
  band(s.x, s.z, r, 0.19, c, f);
  band(s.x, s.z, size, 0.41 * f, c, 0.91 * f, 0, TAU, 0.22 + 0.48 * t);
  for (let j = 0; j < count; j++) {
    const a = (j * TAU) / count;
    const h = (j % 2 === 0 ? 1 : 0.48) * height;
    const u = Math.min(1, 0.27 + t * 4) * f * f;
    const base = inner + (r - inner) * (0.7 + 0.21 * Math.sin(j * 7.2));
    shard(s.x, s.z, a, inner + 0.12, r, 0.12, 0.23, 0.14 * f, c, f);
    shard(s.x, s.z, a, base, base + u * 1.2, 0.11, 0.18 + h * u, 0.68 * f, c, Math.min(1, f * 1.65));
  }
  if (nova)
    for (let j = 0; j < 3; j++)
      band(s.x, s.z, size * 0.81, 0.19, violet, f, t * 4 + (j * TAU) / 3, 1.62, 0.45 + t * 2.3);
}

function sigil(s: Strike, t: number): void {
  const web = s.kind === ZRANK.leader;
  const c = web ? ice : violet;
  const r = web ? RANK_BURST.silk.radius : RANK_BURST.seal.radius;
  const f = 1 - t;
  band(s.x, s.z, r, 0.1, c, f);
  for (let j = 0; j < 8; j++) {
    const a = (j * TAU) / 8;
    shard(s.x, s.z, a, r, 0, 0.13, web ? f * 0.86 : 0.14, 0.095, c, f);
    if (web) band(s.x, s.z, r * 0.64, 0.055, c, f, a, 0.71, 0.16 + 0.23 * f);
    else {
      shard(s.x, s.z, a, r * 0.81, r * 0.95, 0.1, (j % 2 ? 1.35 : 2.44) * f, 0.23 * f, c, f);
      band(s.x, s.z, r * 0.8, 0.08, c, f, a + 2 * t, 0.51);
    }
  }
}
onFxStep((dt) => {
  tell();
  for (const s of slots) {
    if (s.age >= s.life) continue;
    const t = s.age / s.life;
    if (s.kind === ZRANK.elite) talon(s.x, s.z, s.yaw, s.scale, scarlet, 1 - t);
    else if (s.kind === ZRANK.ram) band(s.x, s.z, 1.3 * Math.sqrt(t), 0.11, fire, 1 - t);
    else if (s.kind === ZRANK.leader || s.kind === ZRANK.champion) sigil(s, t);
    else crown(s, t);
    s.age += dt;
  }
  flushStrikes();
});
