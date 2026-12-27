// A piece of the court that is no figure: a hall, a tower with its loose crystal, or one of its wares.
import { lerp, lerpAngle } from '@wc3dev/core';
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { type ArcaneId, isSpire, LANCE_SEAT, SPIRE } from '../data/arcane-lab.ts';
import { groundY } from '../world/heights.ts';
import { coat } from './coat.ts';
import { arcaneModel } from './files.ts';
import { gateInk } from './inks.ts';
import type { Spire } from './spires.ts';
import { hinge } from './turret.ts';

/** Loose parts: which model, and where it sits on its tower. */
const LOOSE: Partial<Record<ArcaneId, { id: string; y: number; z: number }>> = {
  T01: { id: 'C01', y: 0.12, z: -0.57 },
  T05: { id: 'C05', ...LANCE_SEAT },
};
/** The opening of the portal's arch: width, height, foot. */
const ARCH = { w: 4.7, h: 9.6, y: 1.5 } as const;
const now = uniform(0);
const box = new T.Box3();

function portal(): T.Mesh {
  const geo = new T.PlaneGeometry(ARCH.w, ARCH.h);
  geo.translate(0, ARCH.y + ARCH.h / 2, 0);
  geo.setAttribute('aSeed', new T.Float32BufferAttribute([3, 1, 3, 1, 3, 1, 3, 1], 2));
  geo.setAttribute('aTint', new T.Float32BufferAttribute(new Float32Array(12), 3));
  const mesh = new T.Mesh(geo, gateInk(now));
  mesh.renderOrder = 7;
  return mesh;
}
export class CourtPiece {
  readonly id: ArcaneId;
  readonly root = new T.Group();
  readonly power = uniform(0.5);
  readonly loose: T.Object3D | undefined;
  private readonly bow: ReturnType<typeof hinge> | undefined;
  triangles = 0;
  /** Height its foot has over the ground at rest. */
  private readonly foot: number;

  constructor(id: ArcaneId, light: T.Node<'float'> | null = this.power) {
    this.id = id;
    this.root.add(this.dress(id, light));
    const part = LOOSE[id];
    if (part) {
      this.loose = this.dress(part.id, light);
      if (id === 'T05') this.bow = hinge(this.loose);
      this.loose.position.set(0, part.y, part.z);
      this.root.add(this.loose);
    }
    if (isSpire(id)) this.root.scale.setScalar(SPIRE[id].size);
    if (id === 'B06') this.root.add(portal());
    this.foot = id.startsWith('W') ? 0.7 - box.setFromObject(this.root).min.y : 0;
  }
  private dress(id: string, light: T.Node<'float'> | null): T.Object3D {
    const own = arcaneModel(id).scene.clone();
    let mat: T.Material | undefined;
    own.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      if (o.layers.isEnabled(0)) this.triangles += (o.geometry.index?.count ?? 0) / 3;
      if (!light || !(o.material instanceof T.MeshStandardMaterial)) return;
      mat ??= coat(o.material, light, { warm: id === 'T02' || id === 'W03' || id === 'W06' });
      o.material = mat;
    });
    return own;
  }
  place(x: number, z: number, yaw: number): void {
    this.root.position.set(x, groundY(x, z), z);
    this.root.rotation.y = yaw;
  }
  /** A tower at work: brighter as its spell gathers; the lance follows its foe. `a`: how far into the step. */
  follow(s: Spire, a: number): void {
    const { windup } = SPIRE[s.id];
    this.power.value = 0.6 + (s.t >= 0 && s.t < windup ? 2 * (s.t / windup) : 0) + s.charge;
    if (!this.bow || !this.loose) return;
    this.loose.rotation.y = lerpAngle(s.pyaw, s.yaw, a) - s.front;
    this.bow.value = lerp(s.pdip, s.dip, a);
  }
  /** Seconds `t`: what floats drifts, what is on show turns. */
  drift(t: number, size = 1): void {
    now.value = t;
    const { x, z } = this.root.position;
    const y = groundY(x, z);
    if (this.id === 'B01') this.root.position.y = y + (3.4 + 0.45 * Math.sin(t * 0.5)) * size;
    else if (this.id.startsWith('W')) {
      this.root.position.y = y + this.foot + 0.08 * Math.sin(t * 1.4 + x);
      this.root.rotation.y = t * 0.6 + x;
    }
    if (this.id === 'T01' && this.loose) this.loose.position.y = 0.32 + 0.14 * Math.sin(t * 1.3);
  }
}
