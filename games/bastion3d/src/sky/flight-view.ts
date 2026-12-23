// What flies, in three instanced draws: rockets and the great missile cut from the towers' own models, and brass.
import { showInstances, worldGeometry } from '@wc3dev/render';
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import type { SkyId } from '../data/sky-lab.ts';
import { SIEGE } from '../data/sky-war.ts';
import { dice } from '../fx/dice.ts';
import type { Tint } from '../fx/fire-stage.ts';
import { silverRound } from '../fx/metal-shot.ts';
import { groundY } from '../world/heights.ts';
import { skyModel } from './files.ts';
import { lit } from './machine.ts';
import type { Sees } from './sight.ts';
import type { Tempest } from './storm.ts';
import { crawl, VOLT } from './volt.ts';
import { type Note, type Shot, WAR } from './war.ts';

const FLAME: Tint = [1.7, 0.55, 0.12];
const BLUE: Tint = [0.2, 0.7, 2];
const SMOKE: Tint = [0.3, 0.29, 0.28];
const AHEAD = new T.Vector3(1, 0, 0);
const PULL = 13;

/** Part `name` of model `id` as one mesh, its nose along +x. `tilt` undoes how it lies on its rack. */
function piece(id: SkyId, name: string, max: number, tilt = 0): T.InstancedMesh {
  const { scene } = skyModel(id);
  scene.updateMatrixWorld(true);
  const mesh = scene.getObjectByName(`${name}-mesh`);
  if (!(mesh instanceof T.Mesh) || !(mesh.material instanceof T.MeshStandardMaterial)) throw Error(`No part ${name}`);
  const geo = worldGeometry(mesh, { position: 3, normal: 3, uv: 2 });
  geo.center();
  geo.rotateZ(tilt);
  return fleet(geo, lit(mesh.material, uniform(1.4)), max);
}
function fleet(geo: T.BufferGeometry, mat: T.Material, max: number): T.InstancedMesh {
  const out = new T.InstancedMesh(geo, mat, max);
  out.frustumCulled = false;
  out.castShadow = true;
  showInstances(out, 0);
  return out;
}
export class FlightView {
  readonly group = new T.Group();
  private readonly rockets = piece('T07', 'rocket0', 48);
  private readonly missiles = piece('T09', 'missile', 3, 0.4);
  private readonly brass: T.InstancedMesh;
  private readonly body = new T.Object3D();
  private readonly way = new T.Vector3();
  private readonly n = [0, 0, 0];

  constructor() {
    const mat = new T.MeshStandardNodeMaterial({ color: 0xb98a3e, metalness: 0.85, roughness: 0.34 });
    this.brass = fleet(silverRound.clone().rotateY(Math.PI / 2), mat, 110);
    this.group.add(this.rockets, this.missiles, this.brass);
  }
  private put(k: 0 | 1 | 2, x: number, y: number, z: number, long: number, size: number, spin: number): void {
    const mesh = [this.rockets, this.missiles, this.brass][k];
    if (this.n[k] >= mesh.instanceMatrix.count) return;
    const { body } = this;
    body.position.set(x, y, z);
    body.quaternion.setFromUnitVectors(AHEAD, this.way);
    body.rotateX(spin);
    body.scale.set(long, size, size);
    body.updateMatrix();
    mesh.setMatrixAt(this.n[k]++, body.matrix);
  }
  draw(s: Tempest, lag: number, sees: Sees): void {
    this.n.fill(0);
    for (const shot of WAR.shots) if (sees(shot.x, shot.z, 8)) this.shot(s, shot, lag);
    for (const n of WAR.notes) if (n.kind === 'tracer') this.casing(n, WAR.time - lag - n.at);
    for (const [k, mesh] of [this.rockets, this.missiles, this.brass].entries()) {
      showInstances(mesh, this.n[k]);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  private shot(s: Tempest, p: Shot, lag: number): void {
    const { x, y, z, vx, vy, vz, seed } = p;
    this.way.set(vx, vy, vz);
    if (p.kind === 'rocket' || p.kind === 'rain') {
      const big = p.kind === 'rocket' ? 1.25 : 0.85;
      this.put(0, x, y, z, big * 1.9, big, p.t * 9);
      s.jet(
        x - vx * 0.4 * big,
        y - vy * 0.4 * big,
        z - vz * 0.4 * big,
        -vx,
        -vy,
        -vz,
        2 * big,
        0.62 * big,
        FLAME,
        seed,
      );
      s.glow(x - vx * 0.5, y - vy * 0.5, z - vz * 0.5, 2 * big, FLAME, 0.5);
      this.trail(s, p, big, lag);
    } else if (p.kind === 'shell') {
      this.put(2, x, y, z, 0.95, 1.8, 0);
      s.beam([x - vx * 2.6, y - vy * 2.6, z - vz * 2.6], [x, y, z], 0.42, FLAME, seed, 0.25);
    } else if (p.kind === 'sabot') {
      this.put(2, x, y, z, 2.1, 1.5, 0);
      s.beam([x - vx * 6, y - vy * 6, z - vz * 6], [x, y, z], 0.7, BLUE, seed, 0.1);
      s.fire.field.ring(x, z, 0, 0.9, 0.7, 0.35);
    } else if (p.kind === 'siege') this.siege(s, p, lag);
    else {
      s.glow(x, y, z, 1.7, BLUE, 1.4);
      crawl(x, y, z, 0.42, s.time, seed, 5, 0.9, VOLT);
      s.beam([x - vx * 3, y - vy * 3, z - vz * 3], [x, y, z], 0.55, BLUE, seed, 0.2);
    }
  }
  /** Smoke hangs where the motor passed: found again from the shot's straight way back. */
  private trail(s: Tempest, p: Shot, big: number, lag: number): void {
    const puffs = Math.min(9, Math.floor(p.t / 0.03));
    for (let k = 1; k <= puffs; k++) {
      const a = k * 0.045;
      const back = a * 17;
      if (a > p.t - lag) break;
      const [x, y, z] = [p.x - p.vx * back, p.y - p.vy * back, p.z - p.vz * back];
      s.dust(x, y, z, big * (0.45 + a * 1.9), p.seed + k * 3, 0.2 + a * 1.5, SMOKE);
    }
  }
  private siege(s: Tempest, p: Shot, lag: number): void {
    const { x, y, z, vx, vy, vz, seed } = p;
    this.put(1, x, y, z, 1, 1, p.t * 0.7);
    const [bx, by, bz] = [x - vx * 2.4, y - vy * 2.4, z - vz * 2.4];
    const dive = p.t > SIEGE.lift + SIEGE.over;
    // the motor cuts back as it goes over the top and burns full for the dive
    const push = p.t < SIEGE.lift ? 1 : dive ? 1.35 : 0.55;
    s.jet(bx, by, bz, -vx, -vy, -vz, 7.5 * push, 2.1, FLAME, seed);
    s.jet(bx, by, bz, -vx, -vy, -vz, 4.2 * push, 1.1, BLUE, seed + 5);
    s.glow(bx, by, bz, 7 * push, FLAME, 0.8);
    if (dive) s.glow(x + vx * 2, y + vy * 2, z + vz * 2, 4.4, BLUE, 0.7);
    const n = Math.min(16, Math.floor((p.t - lag) / 0.045));
    for (let k = 1; k <= n; k++) {
      const a = k * 0.06;
      const back = 2.4 + a * 26;
      s.fire.smoke(x - vx * back, y - vy * back, z - vz * back, 1.7 + a * 3.4, seed + k * 5, 0.12 + a * 0.8);
    }
  }
  /** A spent case thrown out of the breech, down and away. */
  private casing(n: Note, a: number): void {
    if (a < 0 || a > 1.1) return;
    const [px, py, pz] = n.path;
    const [fx, fz] = [Math.sin(n.yaw), Math.cos(n.yaw)];
    const out = 2 + 1.4 * dice(n.seed, 81);
    const [x, z] = [px - fx * 3.1 - fz * (0.7 + out * a) * 1, pz - fz * 3.1 + fx * (0.7 + out * a) * 1];
    const y = Math.max(groundY(x, z) + 0.05, py + (2.4 + dice(n.seed, 82)) * a - 0.5 * PULL * a * a);
    const spin = a * 21 + n.seed;
    this.way.set(Math.cos(spin), Math.sin(spin), 0.2).normalize();
    const s = 1 - Math.max(0, (a - 0.8) / 0.3);
    this.put(2, x, y, z, 0.24 * s, 0.62 * s, 0);
  }
}
