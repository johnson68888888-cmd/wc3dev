// A nest at work. The matriarch's: hot breath out of its tunnel, pebbles that jump on the ramp, five seams that spread
// before it, and the earth her claws throw up as she drags herself out.
import * as T from 'three/webgpu';
import type { CalamityId } from '../data/calamity.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import { type Brood, CLOD, FUME, OFFAL } from './brood.ts';
import { calamityModel } from './files.ts';
import { CitadelGate } from './gate-show.ts';
import { HEAVE, LUNGES } from './matriarch-birth.ts';
import { GROWS, NEST, nestAge, nestSpot, SETTLES } from './nest.ts';

const clip = (u: number) => Math.min(1, Math.max(0, u));
export class NestView {
  readonly group = new T.Group();
  private readonly models: Readonly<Record<CalamityId, T.Object3D>>;
  private readonly gate: CitadelGate;
  constructor() {
    this.models = { M33: calamityModel('B04').scene, K24: calamityModel('B01').scene };
    this.gate = new CitadelGate(this.models.K24);
    this.group.add(...Object.values(this.models), this.gate.group);
  }
  frame(s: Brood, now: number): void {
    const { state, id } = NEST;
    this.group.visible = state !== 'none';
    if (state === 'none') return;
    const a = nestAge(now);
    const force = forceOf(a);
    const quiver = force * (id === 'M33' ? 0.035 : 0.02);
    this.group.position.set(
      NEST.x + quiver * Math.sin(now * 61),
      groundY(NEST.x, NEST.z) - 0.1,
      NEST.z + quiver * Math.sin(now * 53),
    );
    this.group.rotation.y = NEST.yaw;
    for (const [k, m] of Object.entries(this.models)) m.visible = k === id;
    this.gate.group.visible = id === 'K24';
    if (id === 'K24') {
      this.gate.frame(s, a, now, force);
      return;
    }
    if (force > 0) breathe(s, now, force);
    seams(s, a);
    if (state === 'out') scramble(s, a);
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
    const y = groundY(x, z) + 1.6 + 2.6 * dice(i, 4) + u * 1.5;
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
    s.air.fire.rock.push(x, groundY(x, z) + 0.1 + hop, z, size, size, size, i, u * 4 * force, i * 2 + u * 3 * force, 0);
  }
}
/** Five seams run out in front of the ramp while it grows, and close again. */
function seams(s: Brood, a: number): void {
  const { state } = NEST;
  const grown = state === 'grow' ? clip(a / GROWS) : 1;
  const left = state === 'off' ? clip(1 - a / SETTLES) : state === 'out' ? clip(1 - (a - 6) / 3) : 1;
  if (left <= 0) return;
  const [x, z] = nestSpot(NEST.mouth + 6, 0);
  s.throat(x, z, 7.5, NEST.yaw);
  s.pitLife.value.set(0, 0.76 * grown, left, 0.5 + 0.4 * Math.sin(a * 3));
  s.pitBeat.value.set(1, 0, 0, 0);
}
/** Each pull throws the ground back from her claws. */
function scramble(s: Brood, a: number): void {
  for (let k = 0; k < 4; k++) {
    const b = a - LUNGES - k * HEAVE;
    if (b <= 0 || b > 2) continue;
    camShake(0.045 * Math.exp(-b * 8));
    const ahead = NEST.mouth - 5 + k * 8;
    for (const side of [-3, 3]) {
      const [px, pz] = nestSpot(ahead, side);
      s.hurl(px, pz, 0.6, b, 8, 9, 1.3, 300 + k * 50 + side);
      for (let i = 0; i < 9; i++) {
        const j = k * 40 + i + side;
        const r = (3 + 3 * dice(j, 2)) * (1 - Math.exp(-b * 4));
        const turn = NEST.yaw + Math.sign(side) * (0.6 + 1.6 * dice(j, 1));
        const [x, z] = [px + Math.sin(turn) * r, pz + Math.cos(turn) * r];
        s.dust(x, groundY(x, z) + 0.5 + b * 1.5 * dice(j, 3), z, 1.2 + b * 2, j, 0.05 + b * 0.47, CLOD);
      }
    }
  }
}
