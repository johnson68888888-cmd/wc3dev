// The wings of dawn: they open over the watcher at the sim event and shed light and feathers.
import { SKILL } from '../data/skills.ts';
import { camera } from '../render/render.ts';
import { groundY } from '../world/heights.ts';
import { onFxStep } from './fx.ts';
import { RITE } from './ritual-batch.ts';
import { TONE } from './ritual-mats.ts';

const sunrise = { x: 0, z: 0, t: 1, yaw: 0 };
export function startDawn(x: number, z: number): void {
  sunrise.x = x;
  sunrise.z = z;
  sunrise.t = 0;
  sunrise.yaw = Math.atan2(camera.position.x - x, camera.position.z - z);
}
export function clearHeroRites(): void {
  sunrise.t = 1;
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
  for (let j = 0; j < 17; j++) {
    const a = j * 2.4;
    const d = r * (0.21 + 0.68 * ((j * 0.618) % 1));
    const px = x + d * Math.sin(a);
    const pz = z + d * Math.cos(a);
    const g = groundY(px, pz);
    const q = Math.max(0, Math.min(1, (t - 0.09 - (j % 5) * 0.056) * 1.6));
    const f = Math.sin(q * Math.PI) * k;
    const side = Math.sin(5.5 * q + j) * 1.2;
    const height = g + (h - g + 0.3) * (1 - q * q);
    RITE.plume.stand(px + side, height, pz, 0.33, 1.04, 0.83 * f, TONE.wind, a + q * 4, 1.24 + q, side + 0.8);
    if (j % 2) continue;
    const pulse = Math.max(0, 1 - Math.abs(t * 3.4 - 0.18 - d * 0.042));
    RITE.column.link(px, g, pz, x + (px - x) * 0.34, h + 0.67, z + (pz - z) * 0.34, 2.86, 0.108 * pulse, TONE.wind);
    RITE.star.face(px, g + 0.53, pz, 0.58, 0.73 * pulse, TONE.wind);
  }
  sunrise.t += dt / 2.22;
}

onFxStep((dt) => {
  if (sunrise.t < 1) dawn(dt);
});
