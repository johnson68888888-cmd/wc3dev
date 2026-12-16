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
import { RITE } from './ritual-batch.ts';
import { TONE } from './ritual-mats.ts';
import { CHAR, eject, fork, rupture } from './ritual-motion.ts';
import { flushStrikes, ribbonPoint, shard, talon } from './strike-batch.ts';

const fire = [4.9, 0.38, 0.028] as const;
const scarlet = [4.1, 0.04, 0.14] as const;
const K = { slam: E.bossImpact, nova: E.bossNova, echo: E.bossEcho } as const;
const slots = Array.from({ length: 36 }, () => ({ x: 0, z: 0, yaw: 0, scale: 1, kind: 0, age: 0, life: 0 }));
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
  s.life = kind === K.nova ? 1.64 : boss ? 1.16 : kind === ZRANK.elite ? 0.24 : kind === ZRANK.ram ? 0.59 : 1.04;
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
    fxFlash(x, y + 1.3, z, 25, 0xffad39);
    fxDebris(x, z, 7, 4.8, 0.094);
  } else if (kind === ZRANK.ram) {
    fxDebris(x, z, 6, 4, 0.125);
    fxSparks(x, y + 0.4, 9, 4);
    thumpAt(x, z, 0.28);
  }
}

/** Jagged, branching pressure cracks. The last vertices stop at the damage boundary. */
function cracks(x: number, z: number, inner: number, outer: number, t: number, voidStorm = false): void {
  const n = voidStorm ? 19 : 15;
  const c = voidStorm ? CHAR.arc : CHAR.fire;
  for (let j = 0; j < n; j++) {
    const a = j * 2.4;
    const w = 0.047 + 0.038 * ((j * 0.67) % 1);
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const d = inner + (outer - inner) * u;
      const yaw = a + 0.095 * Math.sin(i * 7.93 + j * 13.64) + (voidStorm ? u * 0.67 : 0);
      const dx = Math.sin(yaw);
      const dz = Math.cos(yaw);
      const px = x + d * dx;
      const pz = z + d * dz;
      const hot = 0.29 + 0.7 * Math.exp(-((u - t) ** 2) * 19);
      const width = w * (0.42 + hot) * (i === 10 ? 0.19 : 1);
      ribbonPoint(i === 0, px, groundY(px, pz) + 0.147, pz, dz * width, 0.01, -dx * width, c, hot * (0.37 + 0.61 * t));
    }
  }
}

function gather(x: number, z: number, t: number): void {
  const y = groundY(x, z);
  const r = BP.novaR;
  cracks(x, z, 1.12, r, t, true);
  RITE.faults.stand(x, y + 0.11, z, r, 1, 0.49 + 0.48 * t, TONE.rift);
  const h = y + 4.9 + 1.6 * t;
  RITE.globe.face(x, h, z, 3.35 * Math.sqrt(t), Math.min(1, t * 3), TONE.rift);
  for (let j = 0; j < 12; j++) {
    const a = j * 2.399 + t * 3;
    const d = r * (0.45 + 0.47 * ((j * 0.628) % 1) - 0.29 * t);
    const px = x + d * Math.sin(a);
    const pz = z + d * Math.cos(a);
    const k = t * (0.46 + 0.53 * ((j * 0.763) % 1));
    const py = y + k * 3.96;
    RITE.rock.stand(px, py, pz, 0.27 * k, 0.62 * k, 0.73, TONE.rift, a, 4 * t + j, 2 * t);
    if (j % 4 !== 0) continue;
    fork(x, h, z, px, py, pz, Math.floor(t * 14) + j, 0.081, CHAR.arc, t * t);
  }
}

function tell(): void {
  const i = bossIndex();
  if (i < 0 || Z.state[i] === ZSTATE.dying || zHiddenByFog(i) || !inView(Z.x[i], Z.z[i], BP.novaR + D.reach)) return;
  const bx = Z.x[i];
  const bz = Z.z[i];
  if (BOSS.phase === 3 && BOSS.novaCd > 0 && BOSS.novaCd <= 1.2) gather(bx, bz, 1 - BOSS.novaCd / 1.2);
  if (BOSS.chargeT > 0) {
    for (let j = -1; j <= 1; j += 2) {
      const a = Z.yaw[i];
      shard(bx + j * Math.cos(a), bz - j * Math.sin(a), a, 0.5, -3.7, 1.32, 0.16, 0.35, fire, 0.86);
    }
  }
  if (BOSS.act !== 'attack') return;
  const { x, z } = slamPoint(i);
  if (BOSS.t < D.impactAt) {
    const u = BOSS.t / D.impactAt;
    cracks(x, z, 0.27, D.impactR, u);
    RITE.ash.stand(x, groundY(x, z) + 0.115, z, D.impactR, 1, 0.14 + 0.56 * u, TONE.magma);
    eject(x, z, D.impactR, 0.68 * (1 - u), TONE.magma, 25, 1.12);
  } else if (BOSS.phase >= 2 && BOSS.t < BP.echoAt) {
    const f = (BOSS.t - D.impactAt) / (BP.echoAt - D.impactAt);
    cracks(x, z, D.impactR, BP.echoR, f);
    RITE.faults.stand(x, groundY(x, z) + 0.12, z, BP.echoR, 1, 0.47 + 0.5 * f, TONE.magma);
  }
}

/** Hook a handful of tall black splinters out of the earth under the paths of the lightning. */
function lashes(x: number, h: number, z: number, r: number, t: number, k: number): void {
  for (let i = 0; i < 5 && k > 0; i++) {
    const a = i * 2.4 + 0.48;
    const len = r * (0.46 + 0.41 * ((i * 0.64) % 1));
    const g = groundY(x + len * Math.sin(a), z + len * Math.cos(a));
    for (let j = 0; j < 13; j++) {
      const u = j / 13;
      const curl = Math.sin(u * Math.PI);
      const angle = a + curl * (0.76 - 0.92 * t);
      const d = (1 - u * u) * len;
      const y = g + (h - g) * u + curl * Math.sin(i * 13.7 + t * 5) * 1.43;
      const w = (0.38 - 0.28 * u) * k;
      const px = x + d * Math.sin(angle);
      const pz = z + d * Math.cos(angle);
      const height = (0.48 + 0.83 * curl) * k;
      RITE.rock.stand(px, y - 0.29 * k, pz, w, height, 0.71 * k, TONE.rift, angle, -u * 1.41, 0.14 * Math.cos(j));
      ribbonPoint(j === 0, px, y, pz, w * Math.cos(angle), w * 0.56, -w * Math.sin(angle), CHAR.arc, k * 0.68);
    }
  }
}

function novaStorm(x: number, z: number, t: number): void {
  const y = groundY(x, z);
  const r = BP.novaR;
  const h = y + 6.5 - Math.min(1, t * 1.35) ** 4 * 5.4;
  const u = Math.max(0, 1 - (1.32 * t) ** 3);
  const f = 1 - t;
  RITE.globe.face(x, h, z, 3.35 * u, u, TONE.rift);
  RITE.faults.stand(x, y + 0.11, z, r, 1, 0.78 * f, TONE.rift);
  RITE.column.link(x, h, z, x, y, z, 1.63, 0.54 * u * u, TONE.rift);
  lashes(x, h, z, r, t, u);
  rupture(x, z, r, t, TONE.rift);
  eject(x, z, r, t, TONE.rift, 86, 5.6);
  for (let i = 0; i < 6 && u > 0; i++) {
    const k = Math.floor(t * 16 + i * 0.54);
    const a = (i * TAU) / 6 + 0.19 * Math.cos(k * 76 + i);
    const d = r * (0.48 + 0.4 * ((i * 0.36) % 1));
    const px = x + d * Math.sin(a);
    const pz = z + d * Math.cos(a);
    const g = groundY(px, pz);
    const glow = (0.69 + 0.31 * Math.sin(k * 53 + i)) * u;
    fork(x, h, z, px, g, pz, k + i, 0.18, CHAR.arc, glow);
    fork(x, h, z, px + d * 0.16, g, pz + 0.37, k - i + 3, 0.074, CHAR.arc, glow * 0.69);
    RITE.star.face(px, g + 0.33, pz, 1.66, glow, TONE.rift);
  }
}

function quake(x: number, z: number, t: number, echo: boolean): void {
  const y = groundY(x, z);
  const r = echo ? BP.echoR : D.impactR;
  const inner = echo ? D.impactR : 0;
  const f = 1 - t;

  if (!echo) {
    RITE.ash.stand(x, y + 0.14, z, r, 1, f ** 0.52, TONE.magma);
    RITE.star.face(x, y + 0.77, z, 3.15, f ** 7, TONE.magma);
  }
  if (echo) RITE.faults.stand(x, y + 0.125, z, r, 1, f, TONE.magma);
  rupture(x, z, r, t, TONE.magma, inner);
  if (!echo) eject(x, z, r, t, TONE.magma, 51, 3.6);
  else
    for (let j = 0; j < 7; j++) {
      const a = j * 2.4;
      const px = x + Math.sin(a) * 5;
      const pz = z + Math.cos(a) * 5;
      RITE.star.face(px, groundY(px, pz) + 0.34, pz, 1.88, f ** 6, TONE.magma);
      eject(px, pz, 1.12, t, TONE.magma, 6, 1.82);
    }
}

function judgment(x: number, z: number, t: number): void {
  const r = RANK_BURST.seal.radius;
  const y = groundY(x, z);
  const f = 1 - t;
  const k = f ** 5;
  RITE.star.face(x, y + 0.54, z, 2.9, k, TONE.sun);
  RITE.ash.stand(x, y + 0.13, z, r, 1, f * 0.87, TONE.sun);
  RITE.wind.stand(x, y, z, 0.47, 3.92 * k, 0.76 * k, TONE.magma, -1.9, 0.46);
  eject(x, z, r, t, TONE.sun, 41, 2.89);
  for (let j = 0; j < 14; j++) {
    const a = j * 2.39996;
    const size = 0.14 + 0.19 * ((j * 0.718) % 1);
    const u = Math.min(1, t * (1.27 + size * 1.47));
    const reach = r * (0.56 + size);
    const d = reach * (1 - (1 - u) ** 3);
    const h = u * (1 - u) * size * 24;
    const px = x + d * Math.sin(a);
    const pz = z + d * Math.cos(a);
    const w = size * (1 - u);
    RITE.rock.stand(px, y + h, pz, w, w * 1.48, f, TONE.magma, a, j + u * 7.1, 3 * u);
    shard(x, z, a, d * 0.58, reach, 0.17, 0.24 + size * 6, 0.12 * f, CHAR.gold, k);
  }
}
function detonate(x: number, z: number, r: number, t: number): void {
  const y = groundY(x, z);
  const f = 1 - t;
  RITE.ash.stand(x, y + 0.13, z, r, 1, 0.89 * f, TONE.magma);
  RITE.star.face(x, y + 0.5, z, r * f, f ** 4, TONE.magma);
  RITE.wind.stand(x, y, z, r * (0.41 + 0.43 * t), 2.84 * f, f, TONE.magma);
  eject(x, z, r, t, TONE.magma, 17, 1.9);
}
function snare(x: number, z: number, t: number): void {
  const r = RANK_BURST.silk.radius;
  const y = groundY(x, z);
  const f = 1 - t;
  RITE.web.stand(x, y + 0.14, z, r * (1 - 0.48 * f ** 12), 1, f ** 0.51, TONE.venom);
  RITE.star.face(x, y + 0.84, z, 1.6, f ** 5, TONE.venom);
  eject(x, z, r, t, TONE.venom, 19, 1.56);
  for (let j = 0; j < 9; j++) {
    const a = j * 2.4;
    const size = r * (0.71 + 0.28 * Math.cos(j * 8.34));
    const h = (1.68 + 0.58 * Math.sin(7 * j)) * f;
    for (let i = 0; i <= 12; i++) {
      const s = i / 12;
      const d = size * (1 - s);
      const w = 0.042 * (1 - 0.41 * Math.sin(Math.PI * s));
      const px = x + Math.sin(a) * d + 0.23 * s * Math.cos(2 * a);
      const pz = z + Math.cos(a) * d + 0.25 * s * Math.sin(a);
      ribbonPoint(i === 0, px, y + 0.16 + s * s * h, pz, w * Math.cos(a), w * 0.47, -w * Math.sin(a), CHAR.silk, f);
      if (i === 9) RITE.star.face(px, y + 0.16 + s * s * h, pz, 0.13, f, TONE.venom);
    }
  }
}
function burst(s: (typeof slots)[number], t: number): void {
  const { x, z, kind } = s;
  if (kind === ZRANK.elite) {
    talon(x, z, s.yaw, s.scale, scarlet, 1 - t);
    RITE.star.face(x, groundY(x, z) + 0.84, z, 0.8, 1 - t, TONE.magma);
  } else if (kind === ZRANK.ram) {
    for (let j = -2; j <= 2; j++) shard(x, z, s.yaw + 0.34 * j, t, 1.75, 0.13, 0.22, 0.16, fire, (1 - t) ** 4);
    eject(x, z, 1.4, t, TONE.magma, 21, 1.16);
    RITE.ash.stand(x, groundY(x, z) + 0.11, z, 1.3, 1, 1 - t, TONE.magma);
  } else if (kind === ZRANK.leader) snare(x, z, t);
  else if (kind === ZRANK.champion) judgment(x, z, t);
  else if (kind === E.splash) detonate(x, z, s.scale, t);
  else if (kind === K.nova) novaStorm(x, z, t);
  else quake(x, z, t, kind === K.echo);
}
onFxStep((dt) => {
  tell();
  for (const s of slots) {
    if (s.age >= s.life) continue;
    const t = s.age / s.life;
    burst(s, t);
    s.age += dt;
  }
});
