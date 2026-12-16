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
import { CHAR, eject, fork, helix, rupture, umbra } from './ritual-motion.ts';
import { band, flushStrikes, type Ink, shard, talon } from './strike-batch.ts';

const fire = [4.9, 0.38, 0.028] as const;
const ember = [2.2, 0.046, 0.009] as const;
const violet = [1.6, 0.1, 4.3] as const;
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
    fxFlash(x, y + 1.3, z, 21, 0xffad39);
  } else if (kind === ZRANK.ram) {
    fxDebris(x, z, 6, 4, 0.125);
    fxSparks(x, y + 0.4, 9, 4);
    thumpAt(x, z, 0.28);
  }
}

function warning(x: number, z: number, r: number, t: number, c: Ink): void {
  band(x, z, r, 0.059 + 0.031 * t, c, 0.48 + t * 0.45);
  for (let i = 0; i < 6; i++) band(x, z, r * (0.9 + 0.083 * t), 0.066, c, 0.65, t * 1.4 + (i * TAU) / 6, 0.74);
}

function gather(x: number, z: number, t: number): void {
  const y = groundY(x, z);
  const r = BP.novaR;
  warning(x, z, r, t, violet);
  RITE.seal.stand(x, y + 0.11, z, r, 1, 0.42 + 0.4 * t, TONE.rift);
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
    helix(x, y + 0.15, z, a, r * 0.87, 4.36 * t, 2.13, 0.13, CHAR.arc, t);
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
    warning(x, z, D.impactR, u, ember);
    RITE.ash.stand(x, groundY(x, z) + 0.115, z, D.impactR, 1, 0.14 + 0.56 * u, TONE.magma);
    eject(x, z, D.impactR, 0.68 * (1 - u), TONE.magma, 25, 1.12);
  } else if (BOSS.phase >= 2 && BOSS.t < BP.echoAt) {
    const f = (BOSS.t - D.impactAt) / (BP.echoAt - D.impactAt);
    band(x, z, D.impactR, 0.09, ember, 0.84);
    warning(x, z, BP.echoR, f, fire);
  }
}

function novaStorm(x: number, z: number, t: number): void {
  const y = groundY(x, z);
  const r = BP.novaR;
  const h = y + 6.5 - Math.min(1, t * 1.35) ** 4 * 5.4;
  const u = Math.max(0, 1 - (1.32 * t) ** 3);
  const f = 1 - t;
  RITE.globe.face(x, h, z, 3.35 * u, u, TONE.rift);
  RITE.seal.stand(x, y + 0.11, z, r, 1, 0.84 * f, TONE.rift);
  RITE.ash.stand(x, y + 0.14, z, r * 0.75, 1, f, TONE.rift);
  RITE.wind.stand(x, y, z, r * (0.29 + t * 0.58), 6.5 * f, 0.73 * f, TONE.rift);
  rupture(x, z, r, t, TONE.rift);
  eject(x, z, r, t, TONE.rift, 86, 5.6);
  band(x, z, r * (1 - f ** 9), 0.26 * f, CHAR.arc, f);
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
  const edge = r - (r - inner) * f ** 9;
  if (!echo) {
    RITE.ash.stand(x, y + 0.14, z, r, 1, f ** 0.52, TONE.magma);
    RITE.star.face(x, y + 0.77, z, 3.15, f ** 7, TONE.magma);
  }
  RITE.wind.stand(x, y, z, edge * 0.96, echo ? 2.43 : 3.12, f * f, TONE.magma);
  rupture(x, z, r, t, TONE.magma, inner);
  band(x, z, edge, 0.24 * f, CHAR.fire, f);
  if (!echo) eject(x, z, r, t, TONE.magma, 51, 3.6);
  else
    for (let j = 0; j < 7; j++) {
      const a = (TAU * j) / 7;
      const px = x + Math.sin(a) * 5;
      const pz = z + Math.cos(a) * 5;
      RITE.wind.stand(px, groundY(px, pz), pz, 0.51, 3.1 * f, f, TONE.magma);
      eject(px, pz, 1.12, t, TONE.magma, 6, 1.82);
    }
}

function judgment(x: number, z: number, t: number): void {
  const r = RANK_BURST.seal.radius;
  const y = groundY(x, z);
  const f = 1 - t;
  const k = Math.max(0, 1 - 1.62 * t);
  umbra(x, z, k);
  RITE.seal.stand(x, y + 0.14, z, r, 1, 0.44 * f, TONE.sun);
  RITE.column.link(x, y + 4.87, z, x, y, z, 1.19 * k, k, TONE.sun);
  RITE.wind.stand(x, y, z, r * 0.79, 3.32, 0.54 * f * f, TONE.sun);
  RITE.star.face(x, y + 0.65, z, 1.89, f ** 4, TONE.sun);
  eject(x, z, r, t, TONE.sun, 26, 2.5);
  for (let j = 0; j < 3 && k > 0; j++) {
    const a = t * 6 + (j * TAU) / 3;
    fork(
      x,
      y + 4.76,
      z,
      x + r * 0.87 * Math.sin(a),
      y,
      z + r * 0.87 * Math.cos(a),
      j + Math.floor(t * 17),
      0.08,
      CHAR.gold,
      k,
    );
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
  RITE.wind.stand(x, y, z, r * 0.75, 1.71, f * 0.45, TONE.venom);
  eject(x, z, r, t, TONE.venom, 19, 1.56);
  for (let j = 0; j < 3; j++)
    helix(x, y + 0.16, z, (j * TAU) / 3 - t * 2, r * 0.81, 1.4 * f, 3.76, 0.075, CHAR.silk, f);
}
function burst(s: (typeof slots)[number], t: number): void {
  const { x, z, kind } = s;
  if (kind === ZRANK.elite) {
    talon(x, z, s.yaw, s.scale, scarlet, 1 - t);
    RITE.star.face(x, groundY(x, z) + 0.84, z, 0.8, 1 - t, TONE.magma);
  } else if (kind === ZRANK.ram) {
    band(x, z, 1.3 * Math.sqrt(t), 0.11, fire, 1 - t);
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
