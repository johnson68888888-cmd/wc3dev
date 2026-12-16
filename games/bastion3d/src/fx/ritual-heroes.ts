// Major hero casts start at the sim event. Persistent wards follow their owner, bursts stay at the impact point.
import { TAU } from '@wc3dev/core';
import { SKILL } from '../data/skills.ts';
import { camera } from '../render/render.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { onFxStep } from './fx.ts';
import { RITE } from './ritual-batch.ts';
import { TONE } from './ritual-mats.ts';
import { CHAR, eject, helix, rupture } from './ritual-motion.ts';
import { band } from './strike-batch.ts';

const sunrise = { x: 0, z: 0, t: 1, yaw: 0 };
const anvil = { x: 0, z: 0, t: 1, r: 0 };
export function startDawn(x: number, z: number): void {
  sunrise.x = x;
  sunrise.z = z;
  sunrise.t = 0;
  sunrise.yaw = Math.atan2(camera.position.x - x, camera.position.z - z);
}
export function startStomp(x: number, z: number, r: number): void {
  anvil.x = x;
  anvil.z = z;
  anvil.r = r;
  anvil.t = 0;
}
export function clearHeroRites(): void {
  sunrise.t = 1;
  anvil.t = 1;
}

/** Two overlapping rows of primaries. The shoulder lifts first, the outermost feathers lag behind. */
function wing(side: number, y: number, k: number): void {
  const { x, z, yaw, t } = sunrise;
  const stroke = Math.cos(5.34 * t);
  const open = 1 - (1 - Math.min(1, 3.7 * t)) ** 3;
  for (let i = 0; i < 30; i++) {
    const outer = i < 16;
    const u = outer ? i / 15 : (i - 16) / 13;
    const root = outer ? 0.73 + u * 2.94 : 0.11 + u * 2.63;
    const d = side * root * open;
    const h = y + 0.27 + u * u * 1.52 + 0.27 * Math.sin(u * 3.6) + stroke * u * 0.92;
    const curl = 0.46 * Math.cos(3 * u + 3 * t) * side;
    const reach = (outer ? 2.23 : 1.27) * (1 + 0.76 * u) * (0.29 + 0.71 * open);
    const tilt = 2.63 - 1.96 * u + 0.32 * Math.sin(u * 3.32 + t * 6.2) - 0.52 * stroke;
    const sweep = side * (tilt * open + 0.48 * (1 - open));
    const depth = (outer ? -0.43 : 0.13) - u * 0.66;
    const px = x + Math.cos(yaw) * d + Math.sin(yaw) * depth;
    const pz = z - Math.sin(yaw) * d + Math.cos(yaw) * depth;
    RITE.plume.stand(px, h, pz, outer ? 0.83 : 0.67, reach, k * 0.86, TONE.wind, yaw + curl, 0.24 * u, -sweep);
    if (i % 5 === 0) RITE.star.face(px, h, pz, 0.42, k, TONE.wind);
  }
}

function dawn(dt: number): void {
  const { x, z, t } = sunrise;
  const y = groundY(x, z);
  const r = SKILL.dawn.r;
  const k = Math.min(1, 7.2 * t + 0.04, 3 * (1 - t));
  const h = y + 3.72 + 2.58 * t + 0.65 * Math.sin(Math.PI * t);
  wing(-1, h, k);
  wing(1, h, k);
  RITE.star.face(x, h, z, 1.62, k, TONE.wind);
  RITE.seal.stand(x, y + 0.11, z, r, 1, 0.64 * (1 - t), TONE.wind);
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    const d = r * (0.64 + 0.24 * ((i * 0.618) % 1));
    const px = x + d * Math.sin(a);
    const pz = z + d * Math.cos(a);
    const g = groundY(px, pz);
    const f = Math.max(0, 1 - t * 1.53);
    RITE.column.link(px, g, pz, px, g + 6 + 3 * Math.sin(i * 4), pz, 0.58, f, TONE.wind);
    RITE.star.face(px, g + 0.45, pz, 0.69, f, TONE.wind);
  }
  sunrise.t += dt / 2.22;
}

function stomp(dt: number): void {
  const { x, z, t, r } = anvil;
  const y = groundY(x, z);
  const f = 1 - t;
  RITE.ash.stand(x, y + 0.13, z, r, 1, f, TONE.steel);
  RITE.wind.stand(x, y, z, r * (1 - f ** 9), 2.39, 0.68 * f * f, TONE.steel);
  eject(x, z, r, t, TONE.wind, 38, 2.06);
  band(x, z, r * (1 - f ** 9), 0.18, CHAR.frost, f);
  rupture(x, z, r, t, TONE.iron);
  anvil.t += dt / 1.1;
}

export function armory(x: number, y: number, z: number): void {
  const ult = G.hero.st.unbowed > 0;
  const key = ult ? 'unbowed' : 'bulwark';
  const life = G.hero.st[key];
  const age = G.hero.stFull[key] - life;
  const k = Math.max(0, Math.min(1, age * 3.8, life * 4));
  const d = ult ? 2.31 : 1.72;
  const n = ult ? 7 : 5;
  const r = SKILL[key].r;
  const hue = ult ? TONE.wind : TONE.steel;
  const wave = Math.max(0, 1 - age * 1.22);
  if (wave > 0) {
    band(x, z, r * (1 - wave ** 4), 0.13, ult ? CHAR.gold : CHAR.frost, wave);
    RITE.seal.stand(x, y + 0.11, z, r, 1, wave * 0.68, hue);
  }
  for (let i = 0; i < n; i++) {
    const a = age * (ult ? 1.69 : 1.26) + (i * TAU) / n;
    const px = x + d * Math.sin(a);
    const pz = z + d * Math.cos(a);
    const h = y + 0.39 + 0.17 * Math.sin(age * 5 + i * 3.22);
    RITE.shield.stand(px, h, pz, 1.39 * k, 1.6 * k, 0.93 * k, TONE.steel, a, 0.13);
    RITE.star.face(px, h + 1.54 * k, pz, 0.52, k, hue);
    helix(x, h + 0.36, z, a, d, 0.63, 0.97, 0.064, ult ? CHAR.gold : CHAR.frost, 0.92 * k);
  }
  if (ult) {
    RITE.seal.stand(x, y + 0.16, z, d * 1.42, 1, 0.79 * k, hue);
    RITE.wind.stand(x, y, z, d, 3.28, 0.39 * k, hue);
  }
}
onFxStep((dt) => {
  if (sunrise.t < 1) dawn(dt);
  if (anvil.t < 1) stomp(dt);
});
