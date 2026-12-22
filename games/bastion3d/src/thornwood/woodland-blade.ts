// Blades of blood: crescents that taper to both points, keen and pale along the outer edge, streaked with flow, and
// torn into strings as they fade. The horns grow two for the charge, and the toss of the crown throws a great one.
import { fbm, showInstances, snoise, sstep, uploadFirst } from '@wc3dev/render';
import {
  attribute,
  cos,
  cross,
  Discard,
  Fn,
  float,
  mix,
  positionGeometry,
  sin,
  smoothstep,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../render/uniforms.ts';

const MAX = 6;

function skin(time: T.Node<'float'>): T.MeshBasicNodeMaterial {
  const m = new T.MeshBasicNodeMaterial({ side: T.DoubleSide, fog: false });
  // arc (rad), radius (m), width (m), age 0..1
  const shape = attribute<'vec4'>('aBlade', 'vec4');
  const t = positionGeometry.x.mul(2);
  const v = positionGeometry.y;
  // it grips the horn with a stub and runs out to a point
  const taper = t
    .mul(t)
    .oneMinus()
    .max(0)
    .pow(0.75)
    .max(smoothstep(-0.7, -1, t).mul(0.22));
  const turn = t.mul(shape.x).mul(0.5);
  const r = shape.y.sub(v.mul(taper).mul(shape.z));
  const centre = attribute<'vec3'>('aCentre', 'vec3');
  const along = attribute<'vec3'>('aAlong', 'vec3');
  const bulge = attribute<'vec3'>('aBulge', 'vec3');
  m.positionNode = centre
    .add(along.mul(sin(turn).mul(r)))
    .add(bulge.mul(cos(turn).mul(r)))
    .add(
      // hollow ground: the sheet curls sideways towards its back, so no view finds it a mere line
      cross(bulge, along).mul(v.mul(v).mul(taper).mul(shape.z).mul(0.62)),
    );
  const at = vec4(t, v, shape.w, shape.y).toVarying();
  m.colorNode = Fn(() => {
    const long = at.x.mul(at.w);
    const flow = fbm(vec3(long.mul(0.9).sub(time.mul(3.2)), at.y.mul(3.4), at.w));
    const fine = snoise(vec3(long.mul(3.4).sub(time.mul(5)), at.y.mul(9), at.w));
    // the back edge is ragged from the start; age eats the rest from there
    const torn = flow.mul(0.55).add(fine.mul(0.3)).add(0.75);
    Discard(torn.lessThan(at.y.mul(0.75).add(at.z.mul(1.35))));
    const keen = sstep(0.2, 0.02, at.y).mul(at.z.oneMinus());
    const deep = mix(
      vec3(0.34, 0.009, 0.014),
      vec3(0.075, 0.002, 0.005),
      smoothstep(-0.2, 0.55, flow.add(at.y.mul(0.5))),
    );
    const shine = smoothstep(0.42, 0.72, fine.mul(0.6).add(flow)).mul(0.4);
    const ink = mix(deep.add(vec3(0.5, 0.2, 0.19).mul(shine)), vec3(1.05, 0.44, 0.38), keen);
    return vec4(ink.mul(mix(float(1), float(0.5), GU.uNight)), 1);
  })();
  return m;
}

export class BloodBlades {
  readonly mesh: T.InstancedMesh;
  private readonly shape = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private readonly centre = new T.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  private readonly along = new T.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  private readonly bulge = new T.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  private readonly z = new T.Vector3();
  private n = 0;

  constructor(time: T.Node<'float'>) {
    const geo = new T.PlaneGeometry(1, 1, 48, 5).translate(0, 0.5, 0);
    geo.setAttribute('aBlade', this.shape).setAttribute('aCentre', this.centre);
    geo.setAttribute('aAlong', this.along).setAttribute('aBulge', this.bulge);
    this.mesh = new T.InstancedMesh(geo, skin(time), MAX);
    this.mesh.frustumCulled = false;
    showInstances(this.mesh, 0);
  }

  /** A crescent whose two points lie `long` metres apart, from `from` along unit `way`; it bulges towards `out` through
   *  `arc` radians, `wide` metres across. `age` 0..1 tears it up. */
  push(from: T.Vector3, way: T.Vector3, out: T.Vector3, long: number, arc: number, wide: number, age: number): void {
    if (this.n >= MAX || long < 0.05 || age >= 1) return;
    const { z, n } = this;
    z.copy(out).addScaledVector(way, -out.dot(way)).normalize();
    const r = long / (2 * Math.sin(arc / 2));
    const back = Math.cos(arc / 2) * r;
    this.centre.setXYZ(
      n,
      from.x + (way.x * long) / 2 - z.x * back,
      from.y + (way.y * long) / 2 - z.y * back,
      from.z + (way.z * long) / 2 - z.z * back,
    );
    this.along.setXYZ(n, way.x, way.y, way.z);
    this.bulge.setXYZ(n, z.x, z.y, z.z);
    this.shape.setXYZW(n, arc, r, wide, age);
    this.n++;
  }

  end(): void {
    showInstances(this.mesh, this.n);
    for (const a of [this.shape, this.centre, this.along, this.bulge]) uploadFirst(a, this.n * a.itemSize);
    this.n = 0;
  }
}
