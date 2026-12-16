// A broken escapement behind the head and a second set of pinions anchored to the moving bone shoulders.
import { CANTICLE as C, FATHER } from '../data/father.ts';
import { FATHER_SOCKETS as points } from '../render/father-pose.ts';
import { camera } from '../render/render.ts';
import { G } from '../sim/game-state.ts';
import { RITE } from './ritual-batch.ts';
import { TONE } from './ritual-mats.ts';
import { ribbonPoint } from './strike-batch.ts';

const gilt = [1.84, 0.75, 0.17] as const;
const blood = [2.37, 0.028, 0.055] as const;
const clamp = (x: number) => Math.max(0, Math.min(1, x));

function plumage(yaw: number, power: number, recoil: number): void {
  const sn = Math.sin(yaw);
  const cs = Math.cos(yaw);
  const sway = Math.sin(G.time * 1.78);
  for (let i = 0; i < 2; i++) {
    const wing = points[3 + i];
    const side = (wing.x - points[2].x) * cs - (wing.z - points[2].z) * sn < 0 ? -1 : 1;
    for (let k = 0; k < 12; k++) {
      const u = k / 11;
      const a = 0.28 + u * 1.82 + 0.09 * sway + 0.35 * recoil + 0.1 * Math.sin(4.2 * k);
      const sweep = side * a;
      const root = side * (0.17 + 0.91 * u);
      const x = wing.x + cs * root - sn * 0.31;
      const z = wing.z - sn * root - cs * 0.31;
      const y = wing.y + 0.12 + 0.19 * Math.cos(3 * u);
      const l = (0.86 + 0.96 * Math.sin(u * 4.13 + 0.36) + 0.56 * (k % 2)) * (0.72 + 1.01 * power);
      const reach = l * (1 - 0.19 * recoil);
      const w = 0.38 + 0.077 * power;
      RITE.plume.stand(x, y, z, w, reach, 0.83 + 0.16 * power, TONE.ichor, yaw, -0.46 + 0.37 * u, -sweep);
      if (k % 3 === 0) {
        RITE.fang.stand(x, y, z, 0.083, reach * 1.14, 0.73, TONE.gilt, yaw, -0.2, -sweep);
        const d = reach * Math.sin(sweep);
        RITE.star.face(
          x + cs * d,
          y + reach * Math.cos(sweep),
          z - sn * d,
          0.126 + 0.14 * power,
          0.39 + 0.37 * power,
          TONE.sun,
        );
      }
    }
  }
}

function halo(power: number): void {
  const h = points[5];
  const e = camera.matrixWorld.elements;
  const x = h.x - e[8] * 0.73;
  const y = h.y + 0.32 - e[9] * 0.73;
  const z = h.z - e[10] * 0.73;
  const radius = FATHER.crown + power * 0.58;
  RITE.veil.face(x, y, z, radius, 0.59 + power * 0.28, -(G.time % 60) * 0.31 - 0.01);
  // A broken train of red and gold shards drifts up along the sides of the mantle.
  for (let i = 0; i < 15; i++) {
    const f = (i * 0.618 + G.time * (0.29 + (i % 3) * 0.09)) % 1;
    const a = i * 2.4 + G.time * 0.74;
    const r = (0.8 + 0.29 * Math.cos(i * 3.5)) * (1 + power * 0.93);
    const px = x + Math.cos(a) * r;
    const pz = z + Math.sin(a) * r;
    const py = y - 2.87 + 3.25 * f;
    const w = 0.036 * Math.sin(f * Math.PI);
    const ink = i % 2 ? gilt : blood;
    ribbonPoint(true, px, py, pz, w, 0, w, ink, 1);
    ribbonPoint(false, px + w, py - 0.27, pz - w, 0, 0, 0, ink, 0);
  }
}
export function vestments(yaw: number, skill: number, p: number): void {
  const v = skill === C.knell ? 1 : skill === C.ribs ? 0.5 : 0.23;
  const power = skill < 0 ? 0 : clamp(p * 3.2) * clamp((0.85 - p) * 2.94) * v;
  const recoil = skill < 0 ? 0 : clamp(1 - Math.abs(p - 0.57) * 6.6) * v;
  plumage(yaw, power, recoil);
  halo(power);
  const heart = points[2];
  RITE.star.face(
    heart.x + Math.sin(yaw) * 0.38,
    heart.y - 0.23,
    heart.z + Math.cos(yaw) * 0.38,
    0.48 + 0.28 * power,
    0.52 + 0.12 * Math.cos(G.time * 5.1) + power * 0.34,
    skill === C.harvest ? TONE.soul : TONE.ichor,
  );
}
