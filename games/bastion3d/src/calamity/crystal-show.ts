// The fallen emperor's nest: splinters of the night sky stream into the crystal over it while he grows; the point of
// his sword comes through first, then the crystal is gone and he stands in the air where it was.
import { smoothstep, texture, uniform, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import type { Brood } from './brood.ts';
import { NIGHT_COLD, NIGHT_VIOLET, unit } from './eclipse-show.ts';
import { calamityModel } from './files.ts';
import { NEST, nestSpot } from './nest.ts';
import { TAU } from './show-kit.ts';

/** Seconds after the nest opens at which the sword comes through and at which the crystal bursts. */
export const THROUGH = 0.9;
export const STONE_BURSTS = 1.7;
/** Metres: where it floats, ahead of the nest's middle and over the ground, and its height. */
const AT = { ahead: -2.9, foot: 15, tall: 19.4 } as const;
const MIDDLE = AT.foot + AT.tall * 0.42;
type Way = readonly [number, number, number];

export class NightCrystal {
  readonly group = new T.Group();
  private readonly glow = uniform(0.4);
  private readonly stone = calamityModel('C02').scene;
  constructor() {
    this.group.add(this.stone);
    this.stone.traverse((o) => {
      if (!(o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial)) return;
      const { map, normalMap } = o.material;
      const m = new T.MeshStandardNodeMaterial();
      Object.assign(m, { map, normalMap, metalness: 0.2, roughness: 0.25 });
      if (map) {
        const { g, b } = texture(map).rgb;
        m.emissiveNode = vec3(0.75, 0.2, 1.7)
          .mul(smoothstep(0.03, 0.2, b.sub(g)).add(0.05))
          .mul(this.glow);
      }
      o.material = m;
    });
  }
  frame(s: Brood, a: number, now: number, force: number): void {
    const out = NEST.state === 'out';
    const b = out ? a - STONE_BURSTS : -1;
    this.stone.visible = b < 0;
    const beat = Math.exp(-((now * 1.1) % 1) * 5) * force;
    const strain = out ? unit(a / STONE_BURSTS) : 0;
    this.stone.position.set(0.05 * strain * Math.sin(now * 71), AT.foot + 0.35 * Math.sin(now * 0.9), AT.ahead);
    this.glow.value = 0.2 + 0.8 * force * (0.5 + beat) + 2.6 * strain ** 2;
    if (b < 0 && NEST.state !== 'off') this.streams(s, now, force, strain);
    if (out) {
      this.pierced(s, a - THROUGH);
      this.burst(s, b);
    }
  }
  private middle(): Way {
    const [x, z] = nestSpot(AT.ahead, 0);
    return [x, groundY(NEST.x, NEST.z) + MIDDLE, z];
  }
  /** Splinters wind in from all round, slowly at first, and go into the stone. */
  private streams(s: Brood, now: number, force: number, strain: number): void {
    const [x, y, z] = this.middle();
    for (let i = 0; i < 90; i++) {
      if (dice(i, 1) > 0.15 + force) continue;
      const u = (now * (0.16 + 0.1 * dice(i, 2)) + dice(i, 3)) % 1;
      const place = (k: number): Way => {
        const r = 1.2 + (15 + 11 * dice(i, 4)) * (1 - k) ** 1.6;
        const turn = dice(i, 5) * TAU + k * (4 + 3 * strain);
        return [x + Math.sin(turn) * r, y + (dice(i, 6) - 0.5) * (26 * (1 - k) + 9), z + Math.cos(turn) * r];
      };
      const [p, q] = [place(u), place(Math.min(1, u + 0.02))];
      const d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) || 1;
      const long = (0.9 + 2.2 * dice(i, 7) ** 2) * unit(u * 8) * unit((1 - u) * 9);
      const to: Way = [(q[0] - p[0]) / d, (q[1] - p[1]) / d, (q[2] - p[2]) / d];
      s.glass.blade(p, to, long, 0.3 * long, { heat: 0.3 + 1.6 * u * u, seed: i });
    }
    // whole panes of the sky hang round it and close in
    for (let i = 0; i < 6; i++) {
      const turn = (i / 6) * TAU + now * 0.22;
      const r = 12 - 5.5 * force;
      const [dx, dz] = [Math.sin(turn), Math.cos(turn)];
      const size = force * (1 + 0.1 * Math.sin(now + i));
      s.glass.panes.put(
        [x + dx * r, y + 2.5 * Math.sin(now * 0.7 + i * 2), z + dz * r],
        [dz * 4 * size, 0.4, -dx * 4 * size],
        [dx, 9 * size, dz],
        0.2,
        { crack: strain ** 2 * 1.5, heat: 0.4 + strain, seed: i * 9 },
      );
    }
    s.air.glow(x, y, z, 6, NIGHT_VIOLET, 0.25 * force + strain * 0.7);
    camShake(0.01 * force + 0.03 * strain);
  }
  /** Chips fly from where the point came through. */
  private pierced(s: Brood, b: number): void {
    if (b <= 0 || b > 1.6) return;
    const [x, y, z] = this.middle();
    camShake(0.08 * Math.exp(-b * 8));
    const [dx, dz] = [Math.sin(NEST.yaw), Math.cos(NEST.yaw)];
    if (b < 0.25) s.air.glow(x + dx * 3, y, z + dz * 3, 4, NIGHT_COLD, 1.4 * (1 - b / 0.25));
    for (let i = 0; i < 22; i++) {
      const v = 6 + 12 * dice(i, 1);
      const side = (dice(i, 2) - 0.5) * 12 * b;
      const p: Way = [
        x + dx * (2.5 + v * b) + dz * side,
        y + (dice(i, 3) * 9 - 2) * b - 9 * b * b,
        z + dz * (2.5 + v * b) - dx * side,
      ];
      const spin = b * 9 + i;
      s.glass.blade(p, [Math.cos(spin), Math.sin(spin), 0], 0.6 + 1.3 * dice(i, 4), 0.4, { heat: 1.6, seed: i });
    }
  }
  private burst(s: Brood, b: number): void {
    if (b <= 0 || b > 3.4) return;
    const [x, y, z] = this.middle();
    camShake(0.16 * Math.exp(-b * 4.5));
    if (b < 0.4) s.air.glow(x, y, z, 14, NIGHT_VIOLET, 1.8 * (1 - b / 0.4));
    const floor = groundY(NEST.x, NEST.z) + 0.2;
    for (let i = 0; i < 12; i++) {
      const turn = (i / 6) * TAU + (i > 5 ? 0.5 : 0);
      const [dx, dz] = [Math.sin(turn), Math.cos(turn)];
      s.glass.panes.put([x + dx * 3, y + (i > 5 ? 5 : -4), z + dz * 3], [dz * 4.4, 0, -dx * 4.4], [0, 9, 0], 0.6, {
        broken: b + 0.05,
        heat: 1.6 * Math.exp(-b),
        fling: 24,
        floor,
        seed: i * 7,
      });
    }
    for (let i = 0; i < 70; i++) {
      const turn = dice(i, 1) * TAU;
      const v = 8 + 18 * dice(i, 2);
      const run = (1 - Math.exp(-b * 1.3)) / 1.3;
      const p: Way = [
        x + Math.sin(turn) * v * run,
        Math.max(floor - 0.4, y + (dice(i, 3) - 0.4) * 16 + (dice(i, 4) * 14 - 3) * b - 9 * b * b),
        z + Math.cos(turn) * v * run,
      ];
      const spin = Math.min(b, 1.6) * (4 + 8 * dice(i, 5)) + i;
      const long = (1 + 3 * dice(i, 6) ** 2) * unit((3.4 - b) * 2);
      s.glass.blade(p, [Math.cos(spin) * 0.8, Math.sin(spin), 0.4], long, long * 0.32, {
        heat: 1.8 * Math.exp(-b),
        seed: i,
      });
    }
  }
}
