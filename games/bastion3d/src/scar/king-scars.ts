// The Plague King's blows: rotten ground breaks under the fist, bile spurts from the cracks and the wound dries slowly.
// Warnings read the sim clock. A blow stays where it landed after a kill or knockback.
import { TAU } from '@wc3dev/core';
import { thumpAt } from '../audio/sound-at.ts';
import { bossIndex } from '../boss/boss.ts';
import { slamPoint } from '../boss/boss-echo.ts';
import { BOSS } from '../boss/boss-state.ts';
import { AIR, FURROW, KING_JOLT, REEK, SCAR_LIFE, SOILS } from '../data/scars.ts';
import { BOSS_PHASE as BP, BOSS_DEF as D } from '../data/zombies.ts';
import { dice } from '../fx/cards.ts';
import { fxFlash, onFxStep } from '../fx/fx.ts';
import { hitstopTrigger } from '../fx/hitstop.ts';
import { camShake } from '../render/camera.ts';
import { inView } from '../render/in-view.ts';
import { groundY } from '../world/heights.ts';
import { zHiddenByFog } from '../world/vision.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import {
  clamp,
  dustRing,
  ease,
  fling,
  fumes,
  glare,
  gush,
  heave,
  litBy,
  rare,
  slab,
  spatter,
  spray,
} from './gestures.ts';
import { gatherNova, nova } from './king-nova.ts';
import { reek } from './reek.ts';
import { AIRBORNE, SOIL, stones } from './stage.ts';

export type KingBlow = 'slam' | 'echo' | 'nova';
const blows = Array.from({ length: 5 }, () => ({ kind: 'slam' as KingBlow, x: 0, z: 0, age: 9, seed: 0 }));
const track = Array.from({ length: FURROW.max }, () => ({ x: 0, z: 0, yaw: 0, age: FURROW.life as number, seed: 0 }));
let made = 0;
let torn = 0;

export function clearKing(): void {
  for (const b of blows) b.age = 9;
  for (const s of track) s.age = FURROW.life;
  for (const p of reek) p.age = REEK.life;
}

export function kingBlow(kind: KingBlow, x: number, z: number): void {
  if (!inView(x, z, BP.novaR)) return;
  const b = blows[made++ % blows.length];
  b.kind = kind;
  b.x = x;
  b.z = z;
  b.age = 0;
  b.seed = made % 97;
  const jolt = KING_JOLT[kind];
  hitstopTrigger(jolt.stop);
  if (jolt.shake) camShake(jolt.shake);
  fxFlash(x, groundY(x, z) + jolt.high, z, jolt.power, jolt.color);
  if (kind === 'echo') thumpAt(x, z, 0.8);
}

/** Broken plates round the fist: a few great slabs, many shards, all leaning away from the blow. */
function plates(x: number, z: number, a: number, k: number): void {
  const sunk = ease(clamp((a - 2.1) / 1.1));
  const heat = 1.1 * Math.exp(-a * 1.7);
  stones.tint(litBy(SOILS.bile.glow, SOILS.bile.flare, 0.16 * Math.exp(-a * 5)));
  for (let i = 0; i < 72; i++) {
    const id = i + k * 73;
    const turn = i * 2.4 + dice(id, 1) * 0.9 + k;
    const far = D.impactR * (0.2 + 0.76 * Math.sqrt(dice(id, 2)));
    const size = rare(id, 3);
    const up = heave(clamp((a - far * 0.022) / 0.17)) * (1 - sunk);
    const big = 0.26 + 1.15 * size * (far / D.impactR + 0.3);
    const lean = 0.35 + 0.75 * dice(id, 4);
    slab(x + Math.sin(turn) * far, z + Math.cos(turn) * far, turn, big, 0.34 + 1.6 * size, up, lean, heat, id);
  }
  // the fist drives the bedrock up round it: a broken crown, high on some sides and open on others
  for (let i = 0; i < 21; i++) {
    const id = i + k * 17;
    const turn = ((i + 0.9 * dice(id, 5)) / 21) * TAU + k;
    const surge = 0.5 + 0.5 * Math.sin(turn * 2 + k) * Math.sin(turn * 3 + 2.1);
    if (surge < 0.28) continue;
    const far = D.impactR * (0.66 + 0.26 * dice(id, 6));
    const up = heave(clamp((a - 0.03 - 0.06 * dice(id, 7)) / 0.2)) * (1 - sunk);
    const high = 0.7 + 2.3 * surge * rare(id, 8);
    slab(x + Math.sin(turn) * far, z + Math.cos(turn) * far, turn, 0.34 + 0.24 * high, high, up, 0.5, heat, id);
  }
}

/** Dust the colour of the earth, lit from below by the bursting cracks while it is young. */
const dusk = (a: number, k: number) => litBy(AIR.earth, SOILS.bile.flare, k * Math.exp(-a * 6));

function slam(x: number, z: number, a: number, k: number): void {
  const R = D.impactR;
  if (a < 0.14) {
    SOIL.bile.mark(x, z, 0, R * 0.96, 0.95, 0.1);
    SOIL.bile.mark(x, z, 0, R * 0.42, 1, 0.8);
  } else if (a > 0.4 && a < 0.7) spatter(SOIL.bile, x, z, R * 1.5, 26, k);
  SOIL.bile.flare(Math.min(1, 1.25 * Math.exp(-a * 4.2)));
  plates(x, z, a, k);
  glare(x, z, a, 12, R * 0.85, 5, SOILS.bile.flare, k);
  fling(x, z, a, 58, 0.85, 7.6, 11, k);
  // a low wall of dust races past the edge while the heavy column hangs over the fist
  dustRing(x, z, a, 44, R * 0.8, 4.6, 3.4, dusk(a, 0.16), k);
  dustRing(x, z, a * 0.8, 8, R * 0.4, 0.9, 6, dusk(a, 0.22), k + 7);
  gush(x, z, a, 24, R * 0.8, 5.2, AIR.bile, SOILS.bile.flare, k);
  spray(x, z, a, 130, 7.4, 11.5, litBy(AIR.bile, SOILS.bile.flare, 0.1 * Math.exp(-a * 3)), k);
  fumes(x, z, a - 0.35, 16, R * 0.95, 2.9, SCAR_LIFE.slam - 0.5, AIR.fume, k);
}

/** The second break runs from the first one's edge to its own, bursting at uneven places on the way. */
function echo(x: number, z: number, a: number, k: number): void {
  const run = BP.echoR - D.impactR;
  const front = D.impactR + run * Math.min(1, a / 0.26);
  if (a < 0.1) SOIL.bile.mark(x, z, D.impactR * 0.96, BP.echoR * 0.985, 0.35, 0, 0.6);
  if (a < 0.4) SOIL.bile.mark(x, z, Math.max(D.impactR - 0.3, front - 1.1), front * 0.985, 0.95, 0.16);
  else if (a < 0.6) spatter(SOIL.bile, x, z, BP.echoR * 1.1, 22, k);
  SOIL.bile.flare(Math.min(1, 1.3 * Math.exp(-Math.max(0, a - 0.1) * 4)));
  const sunk = ease(clamp((a - 1.7) / 1.1));
  stones.tint(litBy(SOILS.bile.glow, SOILS.bile.flare, 0.16 * Math.exp(-a * 4)));
  for (let i = 0; i < 96; i++) {
    const id = i + k * 59;
    const turn = ((i + (dice(id, 21) - 0.5) * 1.4) / 96) * TAU * 3 + k;
    const far = D.impactR + 0.2 + (run - 0.5) * dice(id, 22);
    const own = a - ((far - D.impactR) / run) * 0.26 - 0.05 * dice(id, 23);
    if (own <= 0) continue;
    // neighbours break together, so the ring has great bursts and quiet gaps
    const surge = 0.5 + 0.5 * Math.sin(turn * 2 + k) * Math.sin(turn * 3 + 1.3);
    const size = rare(id, 24) * (0.3 + surge);
    const px = x + Math.sin(turn) * far;
    const pz = z + Math.cos(turn) * far;
    const up = heave(clamp(own / 0.16)) * (1 - sunk);
    const heat = 1.1 * Math.exp(-own * 1.8);
    slab(px, pz, turn, 0.22 + 0.95 * size, 0.3 + 1.75 * size, up, 0.4 + 0.6 * dice(id, 25), heat, id);
    if (i % 7 === 0 && surge > 0.35) {
      fling(px, pz, own, 6, 0.55, 3.6, 8.6, id);
      spray(px, pz, own, 16, 3.4, 9.6 * (0.5 + surge * 0.5), AIR.bile, id);
      gush(px, pz, own, 5, 0.8, 1.2 + 2.6 * surge, AIR.bile, SOILS.bile.flare, id);
      glare(px, pz, own, 1, 0.3, 2.2 + 2.4 * surge, SOILS.bile.flare, id);
    }
  }
  dustRing(x, z, a - 0.1, 60, BP.echoR * 0.9, 3.6, 3.2, dusk(a - 0.1, 0.14), k + 3);
  fumes(x, z, a - 0.2, 14, BP.echoR * 0.95, 2.2, SCAR_LIFE.echo - 0.4, AIR.fume, k + 5);
}

/** The charge ploughs the earth: each stride leaves torn ground, thrown stone and a wall of dust behind it. */
function plough(dt: number): void {
  const i = bossIndex();
  if (i >= 0 && BOSS.chargeT > 0 && Z.state[i] !== ZSTATE.dying && !zHiddenByFog(i)) {
    const last = track[(torn + FURROW.max - 1) % FURROW.max];
    if (last.age > FURROW.life || Math.hypot(Z.x[i] - last.x, Z.z[i] - last.z) > FURROW.gap) {
      const s = track[torn % FURROW.max];
      s.x = Z.x[i];
      s.z = Z.z[i];
      s.yaw = Z.yaw[i];
      s.age = 0;
      s.seed = torn++ % 997;
    }
  }
  for (const s of track) {
    if (s.age >= FURROW.life) continue;
    furrow(s);
    s.age += dt;
  }
}
function furrow({ x, z, yaw, age: a, seed: k }: (typeof track)[number]): void {
  const side = k & 1 ? 1 : -1;
  const off = side * (0.5 + 0.35 * dice(k, 31));
  const px = x + Math.cos(yaw) * off;
  const pz = z - Math.sin(yaw) * off;
  if (a < 0.1) SOIL.bile.mark(px, pz, 0, 0.8 + 0.6 * dice(k, 32), 0.9, 0.12, 0.7);
  SOIL.bile.flare(0.6 * Math.exp(-a * 5));
  const down = 1 - ease(clamp((a - 1.1) / 0.7));
  const up = heave(clamp(a / 0.15)) * down;
  stones.tint(litBy(SOILS.bile.glow, SOILS.bile.flare, 0.2 * Math.exp(-a * 5)));
  const big = rare(k, 33);
  slab(px, pz, yaw + side * 1.2, 0.5 + 1.1 * big, 0.5 + 1.2 * rare(k, 34), up, 0.7, 0.9 * Math.exp(-a * 2), k);
  slab(px - side * 0.5, pz, yaw - side * 0.7, 0.35 + 0.5 * big, 0.35 + 0.5 * big, up, 0.9, 0.3, k + 500);
  fling(px, pz, a, 7, 0.55, 3.8, 7.6, k);
  if (k % 2) gush(px, pz, a, 2, 0.5, 1.5 + 1.4 * big, AIR.bile, SOILS.bile.flare, k);
  const { dust } = AIRBORNE;
  dust.tint(...dusk(a, 0.08));
  for (let j = 0; j < 2; j++) {
    const high = (2 + 2 * dice(k + j * 7, 35)) * (1 - Math.exp(-a * 5));
    const wx = px + (j ? -1.1 * off : off * a);
    dust.stand(wx, groundY(wx, pz) - 0.1, pz, high * 1.15 + a, high, 0.5, k * 1.3 + j, a / (1.4 + 0.4 * dice(k, 36)));
  }
}

function breathe(dt: number): void {
  const { mist } = AIRBORNE;
  mist.tint(...AIR.fume);
  for (let i = 0; i < REEK.max; i++) {
    const p = reek[i];
    if (p.age >= REEK.life) continue;
    const a = p.age;
    const go = (3.4 + 1.8 * dice(i, 81)) * (1 - Math.exp(-a * 1.7)) * 0.75;
    const side = (dice(i, 82) - 0.5) * a * 1.7;
    const x = p.x + p.dx * go - p.dz * side;
    const z = p.z + p.dz * go + p.dx * side;
    const s = 0.5 + a * (1.3 + 0.7 * dice(i, 83));
    mist.face(x, Math.max(groundY(x, z) + s * 0.3, p.y - a * (0.5 + a * 0.7)), z, s * 1.15, s, i * 3.3, a / REEK.life);
    p.age += dt;
  }
}

/** The ground opens inside the exact reach of what is about to land. */
function tell(): void {
  const i = bossIndex();
  if (i < 0 || Z.state[i] === ZSTATE.dying || zHiddenByFog(i) || !inView(Z.x[i], Z.z[i], BP.novaR + D.reach)) return;
  if (BOSS.phase === 3 && BOSS.novaCd > 0 && BOSS.novaCd <= 1.2) gatherNova(Z.x[i], Z.z[i], 1 - BOSS.novaCd / 1.2);
  if (BOSS.act !== 'attack') return;
  const { x, z } = slamPoint(i);
  if (BOSS.t < D.impactAt) {
    const u = BOSS.t / D.impactAt;
    SOIL.bile.warn(x, z, D.impactR, u);
    // the field takes a few frames to show a mark, so the wound is laid before the warning goes
    if (u > 0.92) SOIL.bile.mark(x, z, 0, D.impactR * 0.97, 0.5, 0, 0.6);
    trickle(x, z, u);
  } else if (BOSS.phase >= 2 && BOSS.t < BP.echoAt)
    SOIL.bile.warn(x, z, BP.echoR, (BOSS.t - D.impactAt) / (BP.echoAt - D.impactAt), D.impactR);
}
/** Pebbles jump and dust puffs out of the opening cracks, faster as the fist comes down. */
function trickle(x: number, z: number, u: number): void {
  const { dust } = AIRBORNE;
  dust.tint(...AIR.earth);
  stones.tint(SOILS.bile.glow);
  for (let i = 0; i < 16; i++) {
    const at = 0.25 + 0.6 * dice(i, 41);
    const a = (u - at) * D.impactAt;
    if (a <= 0 || a > 0.6) continue;
    const turn = i * 2.4;
    const r = D.impactR * Math.min(0.92, at * (0.5 + 0.6 * dice(i, 42)));
    const px = x + Math.cos(turn) * r;
    const pz = z + Math.sin(turn) * r;
    if (i % 2) dust.stand(px, groundY(px, pz) - 0.08, pz, 0.7 + a, 0.8 + a * 1.2, 0.4, i * 2.1, a / 0.6);
    else fling(px, pz, a, 2, 0.17, 0.9, 3.6, i);
  }
}

onFxStep((dt) => {
  tell();
  plough(dt);
  breathe(dt);
  for (const b of blows) {
    if (b.age >= SCAR_LIFE[b.kind]) continue;
    if (b.kind === 'nova') nova(b.x, b.z, b.age, b.seed);
    else if (b.kind === 'echo') echo(b.x, b.z, b.age, b.seed);
    else slam(b.x, b.z, b.age, b.seed);
    b.age += dt;
  }
});
