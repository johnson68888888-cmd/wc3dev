// Hero skill effects: the pierce bolt and its trail, fire rain (meteors, impacts, burning ground, flames), dawn burst.
import { hypot } from '@wc3dev/core';
import { FxInstances, type FxShot, jet } from '@wc3dev/render';
import { DAWN_FX, FLARE_FX, PIERCE_FX } from '../data/skill-fx.ts';
import { SKILL } from '../data/skills.ts';
import { pushFlame } from '../fire/flames.ts';
import { fxFlash, onFxStep } from '../fx/fx.ts';
import { GLOW } from '../fx/glows.ts';
import { FX, fxDust, fxSparks, R, randDisc, randIn } from '../fx/particles.ts';
import { RITE } from '../fx/ritual-batch.ts';
import { TONE } from '../fx/ritual-mats.ts';
import { CHAR, fork } from '../fx/ritual-motion.ts';
import { camShake } from '../render/camera.ts';
import { inView } from '../render/in-view.ts';
import { scene } from '../render/render.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { stormRadius } from './blade-skills.ts';
import { discGeo, pillarGeo, pillarShape, streakGeo } from './skill-mats.ts';

const streak = streakGeo();
const bolts = new FxInstances(streak, GLOW.pierce, PIERCE_FX.pool);
const meteors = new FxInstances(streak.clone().translate(0, 0, -1), GLOW.meteor, FLARE_FX.pool);
const disc = discGeo();
const burns = new FxInstances(disc, GLOW.burn, FLARE_FX.ground.pool);
const pillars = new FxInstances(pillarGeo(), GLOW.pillar, 4, pillarShape);
const suns = new FxInstances(disc, GLOW.sun, 2);
const pools = [bolts, meteors, burns, pillars, suns];
for (const p of pools) scene.add(p.mesh);
burns.mesh.renderOrder = 1;
suns.mesh.renderOrder = 1;

/** Bolts in flight (sparks behind them): start, unit direction, metres flown and sparked. */
const flying = Array.from({ length: PIERCE_FX.pool }, () => ({
  x: 0,
  z: 0,
  y: 0,
  dy: 0,
  len: 0,
  dx: 0,
  dz: 0,
  d: -1,
  sparked: 0,
}));
let nextBolt = 0;

/** The pierce bolt from the hero at (hx, hz) to the line's end (x, z). */
export function fxPierce(hx: number, height: number, hz: number, x: number, z: number): void {
  const P = PIERCE_FX;
  const len = hypot(x - hx, z - hz) || 1;
  const y = groundY(hx, hz) + height;
  const dy = groundY(x, z) + P.y - y;
  bolts.fire({
    x: hx,
    y,
    z: hz,
    dx: x - hx,
    dy,
    dz: z - hz,
    sx: P.w,
    sy: P.w,
    sz: hypot(len, dy),
    life: P.flight + P.fade,
  });
  const b = flying[nextBolt];
  nextBolt = (nextBolt + 1) % flying.length;
  Object.assign(b, { x: hx, z: hz, y, dy: dy / len, len, dx: (x - hx) / len, dz: (z - hz) / len, d: 0, sparked: 0 });
}

function stepBolts(dt: number): void {
  const P = PIERCE_FX;
  for (const b of flying) {
    const len = b.len;
    if (b.d < 0) continue;
    b.d = Math.min(len, b.d + (len / P.flight) * dt);
    for (; b.sparked + P.sparkStep <= b.d; b.sparked += P.sparkStep) {
      const x = b.x + b.dx * b.sparked;
      const z = b.z + b.dz * b.sparked;
      fxSparks(x, b.y + b.dy * b.sparked, z, P.sparks[0], P.sparks[1]);
      fxDust(x, z, ...P.dust);
    }
    const px = b.x + b.dx * b.d;
    const pz = b.z + b.dz * b.d;
    const h = b.y + b.dy * b.d;
    RITE.star.face(px, h, pz, 1.21, 1, TONE.steel);
    fork(b.x, b.y, b.z, px, h, pz, Math.floor(b.d / 2), 0.098, CHAR.frost, 0.78);
    if (b.d < len) continue;
    const ex = b.x + b.dx * len;
    const ez = b.z + b.dz * len;
    fxFlash(ex, groundY(ex, ez) + P.endFlash[0], ez, P.endFlash[1]);
    fxSparks(ex, groundY(ex, ez) + P.y, ez, 11, 4.7);
    if (inView(ex, ez, 2)) camShake(P.endShake);
    b.d = -1;
  }
}

/** Meteor impacts waiting to land: x, z, seconds left (< 0: none). */
const landing = new Float32Array(FLARE_FX.pool * 3).fill(-1);
const velocity = new Float32Array(landing.length);
let nextLanding = 0;
let rainAcc = 0;

/** Scratch shot for meteors (several per frame). */
const drop: Required<FxShot> = {
  ...{ x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, vx: 0, vy: 0, vz: 0, life: 1 },
  ...size(),
};
function size(): { sx: number; sy: number; sz: number } {
  return { sx: FLARE_FX.w, sy: FLARE_FX.w, sz: FLARE_FX.len };
}

/** One meteor falling onto a random point of the patch at (x, z), radius r. */
function meteor(x: number, z: number, r: number): void {
  const M = FLARE_FX;
  const { x: tx, z: tz } = randDisc(x, z, r);
  const ty = groundY(tx, tz);
  const h = randIn(M.height);
  const w = (R() - 0.5) * 0.6;
  // falling direction: down, slanted by `slant` along a shared wind direction ± a little
  const sx = M.slant * Math.cos(0.7 + w);
  const sz = M.slant * Math.sin(0.7 + w);
  const n = Math.sqrt(sx * sx + 1 + sz * sz);
  const life = (h * n) / M.speed;
  const s = drop;
  s.vx = s.dx = (sx / n) * M.speed;
  s.vy = s.dy = (-1 / n) * M.speed;
  s.vz = s.dz = (sz / n) * M.speed;
  s.x = tx - s.vx * life;
  s.y = ty - s.vy * life;
  s.z = tz - s.vz * life;
  s.life = life;
  meteors.fire(s);
  const i = nextLanding * 3;
  nextLanding = (nextLanding + 1) % FLARE_FX.pool;
  landing[i] = tx;
  landing[i + 1] = tz;
  landing[i + 2] = life;
  velocity[i] = s.vx;
  velocity[i + 1] = s.vy;
  velocity[i + 2] = s.vz;
}

function impact(x: number, z: number): void {
  const M = FLARE_FX;
  const y = groundY(x, z);
  fxSparks(x, y + 0.2, z, M.sparks[0], M.sparks[1]);
  jet(FX.embers, x, y + 0.3, z, 0, 1, 0, M.embers, M.emberJet);
  fxDust(x, z, ...M.dust);
  RITE.star.face(x, y + 0.42, z, 1.27, 0.89, TONE.magma);
  if (R() < M.flashOdds) fxFlash(x, y + M.flash[0], z, M.flash[1]);
  if (inView(x, z, 2)) camShake(M.shake);
}

/** The fire rain of a new patch at (x, z), radius r: burning ground and a first volley. */
export function fxFlare(x: number, z: number, r: number): void {
  const B = FLARE_FX.ground;
  burns.fire({ x, y: groundY(x, z) + B.y, z, dx: 0, dy: 0, dz: 1, sx: r, sy: 1, sz: r, life: SKILL.flare.dur });
  for (let k = 0; k < FLARE_FX.volley; k++) meteor(x, z, r);
}

/** Meteors keep falling on every live patch (sim zones), flames burn on it. */
function stepRain(dt: number): void {
  const zones = G.hero.zones;
  for (const zn of zones) {
    rainAcc += dt * FLARE_FX.rate * (zn.r / 4) ** 2;
    for (; rainAcc >= 1; rainAcc--) meteor(zn.x, zn.z, zn.r);
    zoneFlames(zn.x, zn.z, zn.r, zn.left);
  }
  for (let i = 0; i < landing.length; i += 3) {
    if (landing[i + 2] < 0) continue;
    landing[i + 2] -= dt;
    if (landing[i + 2] < 0) impact(landing[i], landing[i + 1]);
    else falling(i, landing[i + 2]);
  }
}

/** Intersect the simulated patch plane exactly when the paired streak expires. */
function falling(i: number, left: number): void {
  const x = landing[i] - velocity[i] * left;
  const z = landing[i + 1] - velocity[i + 2] * left;
  const y = groundY(landing[i], landing[i + 1]) - velocity[i + 1] * left;
  const r = 0.27 + 0.09 * Math.sin(i * 11.2);
  RITE.rock.stand(x, y, z, r, r * 1.6, 1, TONE.magma, i + left * 9, left * 14);
  RITE.star.face(x, y, z, 0.68, 0.61, TONE.magma);
  RITE.column.link(
    x,
    y,
    z,
    x - velocity[i] * 0.16,
    y - velocity[i + 1] * 0.16,
    z - velocity[i + 2] * 0.16,
    0.48,
    0.16,
    TONE.magma,
  );
}

/** Flames at fixed spots of a patch (from its position), growing in and dying down with the time `left`. */
function zoneFlames(x: number, z: number, r: number, left: number): void {
  const F = FLARE_FX;
  const dur = SKILL.flare.dur;
  const env = Math.min(1, (dur - left) / 0.4, left / 0.8);
  RITE.ash.stand(x, groundY(x, z) + 0.124, z, r, 1, 0.61 * env, TONE.magma);
  const n = Math.round(F.flames * (r / 4) ** 2);
  for (let k = 0; k < n; k++) {
    const h = fract(Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453);
    const a = (k / n) * Math.PI * 2 + h * 2;
    const d = Math.sqrt(fract(h * 7.31)) * r * 0.85;
    const fx = x + Math.cos(a) * d;
    const fz = z + Math.sin(a) * d;
    const s = (F.flameS[0] + (F.flameS[1] - F.flameS[0]) * fract(h * 3.7)) * env;
    if (s > 0.05) pushFlame(fx, groundY(fx, fz), fz, s, h * 10);
    if (R() < F.emberOdds * dt60) jet(FX.embers, fx, groundY(fx, fz) + s, fz, 0, 1, 0, 1, F.emberJet);
  }
}
const fract = (v: number): number => v - Math.floor(v);
let dt60 = 1;

/** Dawn around the hero at (x, z): the light pillar, patches of sunlight, motes rising. */
export function fxDawn(x: number, z: number): void {
  const D = DAWN_FX;
  const y = groundY(x, z);
  const up = { x, y, z, dx: 0, dy: 1, dz: 0.0001, life: D.pillar.life };
  pillars.fire({ ...up, sx: D.pillar.r0, sy: D.pillar.h, sz: D.pillar.r0 });
  pillars.fire({ ...up, sx: D.core.r0, sy: D.pillar.h * 1.2, sz: D.core.r0 });
  const r = SKILL.dawn.r;
  suns.fire({ x, y: y + D.disc.y, z, dx: 0, dy: 0, dz: 1, sx: r, sy: 1, sz: r, life: D.disc.life });
  fxFlash(x, y + D.flash[0], z, D.flash[1]);
  for (let k = 0; k < D.motes; k++) {
    const { x: mx, z: mz } = randDisc(x, z, r);
    jet(FX.embers, mx, groundY(mx, mz) + 0.2, mz, 0, 1, 0, 1, D.moteJet);
  }
}

/** Blademaster dash-slash streak along (ox, oz) -> (x, z) using pre-warmed bolt streak + ember sparks. */
export function fxDash(ox: number, oz: number, x: number, z: number): void {
  const len = hypot(x - ox, z - oz);
  if (len < 0.2) return;
  const y0 = groundY(ox, oz) + 1.05;
  const dy = groundY(x, z) + 1.05 - y0;
  bolts.fire({ x: ox, y: y0, z: oz, dx: x - ox, dy, dz: z - oz, sx: 0.28, sy: 0.28, sz: hypot(len, dy), life: 0.28 });
  const steps = Math.max(2, Math.min(8, Math.ceil(len / 1.4)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = ox + (x - ox) * t;
    const pz = oz + (z - oz) * t;
    fxSparks(px, groundY(px, pz) + 0.9, pz, 5, 3.6);
  }
}

let stormAcc = 0;
/** Continuous fiery whirlwind slash sparks & rim dust while Bladestorm is spinning. */
function stepBladestorm(dt: number): void {
  if (G.hero.st.bladestorm <= 0) {
    stormAcc = 0;
    return;
  }
  const hx = G.hero.x;
  const hz = G.hero.z;
  const r = stormRadius();
  stormAcc += dt * 48;
  for (; stormAcc >= 1; stormAcc--) {
    const a = (G.time * 22 + R() * 1.4) % (Math.PI * 2);
    const d = r * (0.45 + R() * 0.55);
    const px = hx + Math.cos(a) * d;
    const pz = hz + Math.sin(a) * d;
    const py = groundY(px, pz) + 0.65 + R() * 0.55;
    fxSparks(px, py, pz, 2, 4.2);
    if (R() < 0.35) jet(FX.embers, px, py, pz, -Math.sin(a), 0.35, Math.cos(a), 1, FLARE_FX.emberJet);
  }
}

/** New game: no effect carries over. */
export function skillFxReset(): void {
  for (const p of pools) p.clear();
  for (const b of flying) b.d = -1;
  landing.fill(-1);
  rainAcc = 0;
  stormAcc = 0;
}

onFxStep((dt) => {
  dt60 = dt * 60;
  stepBolts(dt);
  stepRain(dt);
  stepBladestorm(dt);
  for (const p of pools) p.step(dt);
});
