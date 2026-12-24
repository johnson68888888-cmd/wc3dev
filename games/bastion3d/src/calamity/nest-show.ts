// A nest at work. The matriarch's: hot breath out of its tunnel, pebbles that jump on the ramp, and the hatch before
// it. The emperor's: the citadel, its gate and its wall.
import * as T from 'three/webgpu';
import type { CalamityId } from '../data/calamity.ts';
import { SEAL } from '../data/calamity-war.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { type Brood, CLOD, FUME, OFFAL } from './brood.ts';
import { WidowCourtView } from './court-show.ts';
import { NightCrystal } from './crystal-show.ts';
import { calamityModel } from './files.ts';
import { FurnaceView } from './furnace-show.ts';
import { CitadelGate } from './gate-show.ts';
import { hatchShow } from './hatch-show.ts';
import { floorY } from './lens.ts';
import { GROWS, NEST, nestAge, nestSpot, SETTLES } from './nest.ts';

/** Metres of its own a nest comes up from. */
const DEEP = 30;
const clip = (u: number) => Math.min(1, Math.max(0, u));
/** Both forms of one calamity come out of the same nest. */
export type NestKind = Exclude<CalamityId, 'N02' | 'V13'>;
export const nestKind = (id: CalamityId): NestKind => (id === 'N02' ? 'N01' : id === 'V13' ? 'V12' : id);
type Work = (s: Brood, a: number, now: number, force: number) => void;
/** What is seen of each nest beside its walls, and what goes on in it. */
const WORKS: Readonly<Record<NestKind, (walls: T.Object3D) => { more?: T.Object3D; frame: Work }>> = {
  M33: () => ({
    frame(s, a, now, force) {
      if (force > 0) breathe(s, now, force);
      hatchShow(s, a, now, force);
    },
  }),
  K24(walls) {
    const gate = new CitadelGate(walls);
    return { more: gate.group, frame: (...now) => gate.frame(...now) };
  },
  N01() {
    const crystal = new NightCrystal();
    return { more: crystal.group, frame: (...now) => crystal.frame(...now) };
  },
  V12(walls) {
    const court = new WidowCourtView(walls);
    return { frame: (...now) => court.frame(...now) };
  },
  R01(walls) {
    const furnace = new FurnaceView(walls);
    return { more: furnace.group, frame: (...now) => furnace.frame(...now) };
  },
};
const MODELS: Readonly<Record<NestKind, string>> = { M33: 'B04', K24: 'B01', N01: 'B02', V12: 'B03', R01: 'B05' };
export class NestView {
  readonly group = new T.Group();
  private readonly quiver: number;
  private readonly work: Work;
  constructor(kind: NestKind) {
    const { scene } = calamityModel(MODELS[kind]);
    // the court is repainted, and other pages show it as it is
    const walls = kind === 'V12' ? scene.clone(true) : scene;
    const { more, frame } = WORKS[kind](walls);
    this.work = frame;
    this.quiver = kind === 'M33' ? 0.035 : 0.02;
    this.group.add(walls);
    if (more) this.group.add(more);
  }
  /** The present nest. */
  frame(s: Brood, now: number): void {
    const a = nestAge(now);
    const force = forceOf(a);
    const quiver = force * this.quiver;
    this.group.visible = true;
    this.group.position.set(
      NEST.x + quiver * Math.sin(now * 61),
      floorY(NEST.x, NEST.z) - 0.1 - this.sunk(s, now),
      NEST.z + quiver * Math.sin(now * 53),
    );
    this.group.rotation.y = NEST.yaw;
    this.work(s, a, now, force);
  }
  /** Metres it is still under the ground, or already; the earth breaks up round its walls meanwhile. */
  private sunk(s: Brood, now: number): number {
    const { rose, sinks } = NEST;
    const up = rose === undefined ? 1 : clip((now - rose) / SEAL.rises);
    const down = sinks === undefined ? 0 : clip((now - sinks) / SEAL.sinks);
    if (up >= 1 && down <= 0) return 0;
    const u = down > 0 ? 1 - down * down : 1 - (1 - up) ** 3;
    camShake(0.03 * (1 - u) + 0.01);
    for (let i = 0; i < 60; i++) {
      const turn = i * 2.4;
      const r = DEEP * (0.55 + 0.35 * dice(i, 21));
      const [x, z] = [NEST.x + Math.sin(turn) * r, NEST.z + Math.cos(turn) * r];
      const life = (now * (0.7 + 0.5 * dice(i, 22)) + dice(i, 23)) % 1;
      s.dust(x, floorY(x, z) + 0.6 + 4 * life, z, 1.6 + 3 * life, i, 0.25 + 0.7 * life, CLOD);
      if (i % 3 === 0) s.hurl(x, z, 2, life * 2, 3, 9, 0.6, i);
    }
    return DEEP * (1 - u);
  }
}
/** How hard the thing inside works, 0..1. */
function forceOf(a: number): number {
  if (NEST.state === 'grow') return 0.15 + 0.85 * clip(a / GROWS) ** 1.5;
  if (NEST.state === 'wait') return 0.65 + 0.35 * Math.sin(a * 2.4) ** 4;
  return NEST.state === 'out' ? clip(1 - (a - 2.6) / 1.2) : 0.6 * clip(1 - a / SETTLES);
}
function breathe(s: Brood, now: number, force: number): void {
  const beat = 0.5 + 0.5 * Math.sin(now * (1.8 + force));
  camShake(0.007 * force * beat);
  // breath rolls out along the floor of the tunnel and up at its lip
  for (let i = 0; i < 26; i++) {
    const u = (now * (0.35 + 0.25 * dice(i, 1)) + dice(i, 2)) % 1;
    const [x, z] = nestSpot(3 + u * 17, (dice(i, 3) - 0.5) * (4 + 4 * u));
    const y = floorY(x, z) + 1.6 + 2.6 * dice(i, 4) + u * 1.5;
    s.dust(
      x,
      y,
      z,
      (0.9 + u * 1.7) * (0.5 + 0.6 * force),
      i,
      0.3 + u * 0.68 + (1 - force) * 0.25,
      i % 4 ? CLOD : i % 8 ? FUME : OFFAL,
    );
  }
  for (let i = 0; i < 40; i++) {
    const u = (now * (2.1 + dice(i, 5)) + dice(i, 6)) % 1;
    const [x, z] = nestSpot(8 + 20 * dice(i, 7), (dice(i, 8) - 0.5) * 17);
    const size = 0.14 + 0.3 * dice(i, 9) ** 2;
    const hop = force * (0.4 + 1.1 * dice(i, 10)) * Math.sin(Math.PI * u);
    s.air.fire.rock.push(x, floorY(x, z) + 0.1 + hop, z, size, size, size, i, u * 4 * force, i * 2 + u * 3 * force, 0);
  }
}
