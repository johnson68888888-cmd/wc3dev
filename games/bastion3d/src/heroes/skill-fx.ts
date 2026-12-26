// Hero skill effects: the stones of the fire rain, dawn's light and the sparks of bladestorm; the great casts
// themselves are rites (hero-rites.ts).

import { hypot } from '@wc3dev/core';
import { FxInstances, type FxShot, jet } from '@wc3dev/render';
import { soundField } from '../audio/battle.ts';
import { MIX } from '../data/battle-sound.ts';
import { STORM_RITE } from '../data/hero-rites.ts';
import { DAWN_FX, FLARE_FX } from '../data/skill-fx.ts';
import { SKILL } from '../data/skills.ts';
import { fxDebris, fxFlash, onFxStep } from '../fx/fx.ts';
import { GLOW } from '../fx/glows.ts';
import { FX, fxDust, fxSparks, R, randDisc, randIn } from '../fx/particles.ts';
import { RITE } from '../fx/ritual-batch.ts';
import { TONE } from '../fx/ritual-mats.ts';
import { camShake } from '../render/camera.ts';
import { inView } from '../render/in-view.ts';
import { scene } from '../render/render.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { stormRadius } from './blade-skills.ts';
import { scorchSpot, startRite } from './rite-calls.ts';
import { discGeo, pillarGeo, pillarShape, streakGeo } from './skill-mats.ts';

const streak = streakGeo();
const meteors = new FxInstances(streak.clone().translate(0, 0, -1), GLOW.meteor, FLARE_FX.pool);
const disc = discGeo();
const pillars = new FxInstances(pillarGeo(), GLOW.pillar, 4, pillarShape);
const suns = new FxInstances(disc, GLOW.sun, 2);
const pools = [meteors, pillars, suns];
for (const p of pools) scene.add(p.mesh);
suns.mesh.renderOrder = 1;

/** The pierce bolt from the hero at (hx, hz) to the line's end (x, z). */
export function fxPierce(hx: number, height: number, hz: number, x: number, z: number): void {
  startRite('pierce', hx, hz, hypot(x - hx, z - hz) || 1, Math.atan2(x - hx, z - hz), height);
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
  soundField(x, z, 'cast-ember-hit', MIX.cinder);
  const M = FLARE_FX;
  const y = groundY(x, z);
  fxSparks(x, y + 0.2, z, M.sparks[0], M.sparks[1]);
  jet(FX.embers, x, y + 0.3, z, 0, 1, 0, M.embers, M.emberJet);
  fxDust(x, z, ...M.dust);
  scorchSpot(x, z, 0.45 + 0.6 * R());
  fxDebris(x, z, 3, 4.5, 0.14);
  if (R() < M.flashOdds) fxFlash(x, y + M.flash[0], z, M.flash[1]);
  if (inView(x, z, 2)) camShake(M.shake);
}

/** The fire rain of a new patch at (x, z), radius r: the great stone and a first volley. */
export function fxFlare(x: number, z: number, r: number): void {
  startRite('comet', x, z, r);
  for (let k = 0; k < FLARE_FX.volley; k++) meteor(x, z, r);
}

/** Meteors keep falling on every live patch (sim zones), flames burn on it. */
function stepRain(dt: number): void {
  const zones = G.hero.zones;
  for (const zn of zones) {
    rainAcc += dt * FLARE_FX.rate * (zn.r / 4) ** 2;
    for (; rainAcc >= 1; rainAcc--) meteor(zn.x, zn.z, zn.r);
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
  const r = 0.2 + 0.34 * (0.5 + 0.5 * Math.sin(i * 11.2)) ** 3;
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

/** Dawn around the hero at (x, z): the light pillar, patches of sunlight, motes rising. */
export function fxDawn(x: number, z: number): void {
  const D = DAWN_FX;
  const y = groundY(x, z);
  const up = { x, y, z, dx: 0, dy: 1, dz: 0.0001, life: D.pillar.life };
  pillars.fire({ ...up, sx: D.pillar.r0, sy: D.pillar.h, sz: D.pillar.r0 });
  pillars.fire({ ...up, sx: D.core.r0, sy: D.pillar.h * 1.2, sz: D.core.r0 });
  const r = SKILL.dawn.r;
  suns.fire({ x, y: y + D.disc.y, z, dx: 0, dy: 0, dz: 1, sx: r, sy: 1, sz: r, life: D.disc.life });
  startRite('dawn', x, z, r);
  fxFlash(x, y + D.flash[0], z, D.flash[1]);
  for (let k = 0; k < D.motes; k++) {
    const { x: mx, z: mz } = randDisc(x, z, r);
    jet(FX.embers, mx, groundY(mx, mz) + 0.2, mz, 0, 1, 0, 1, D.moteJet);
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
    const a = (G.time * STORM_RITE.radiansPerSecond + R() * 1.4) % (Math.PI * 2);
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
  landing.fill(-1);
  rainAcc = 0;
  stormAcc = 0;
}

onFxStep((dt) => {
  stepRain(dt);
  stepBladestorm(dt);
  for (const p of pools) p.step(dt);
});
