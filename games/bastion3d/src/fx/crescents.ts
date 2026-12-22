// Crescent blades: sheets that taper to both points, keen along the outer edge, streaked with flow, and torn into
// strings as they fade. Each caster gives them its own matter: the stag's blood, a hero's flame, wind or sunlight.
import { fbm, showInstances, snoise, sstep, uploadFirst } from '@wc3dev/render';
import { attribute, cos, cross, Discard, Fn, positionGeometry, sin, smoothstep, vec3, vec4 } from 'three/tsl';
import * as T from 'three/webgpu';

type F = T.Node<'float'>;
/**
 * Colour from a broad and a fine noise, the place across the blade (0 edge, 1 back), how keen it is there, and `hue`.
 */
export type BladeInk = (flow: F, fine: F, back: F, keen: F, hue: F) => T.Node<'vec3'>;

function skin(time: F, ink: BladeInk): T.MeshBasicNodeMaterial {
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
  const hue = attribute<'float'>('aHue', 'float').toVarying();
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
    // wind and light (hue 1 and up) are only strands behind the edge
    const strand = snoise(vec3(long.mul(0.32).sub(time.mul(2.4)), at.y.mul(7), at.w))
      .mul(0.9)
      .add(0.15);
    const thin = strand.mul(hue.clamp(0, 1)).mul(smoothstep(0.06, 0.3, at.y));
    const torn = flow.mul(0.55).add(fine.mul(0.3)).add(0.75).sub(thin);
    Discard(torn.lessThan(at.y.mul(0.75).add(at.z.mul(1.35))));
    const keen = sstep(0.2, 0.02, at.y).mul(at.z.oneMinus());
    return vec4(ink(flow, fine, at.y, keen, hue), 1);
  })();
  return m;
}

export class Crescents {
  readonly mesh: T.InstancedMesh;
  private readonly shape: T.InstancedBufferAttribute;
  private readonly centre: T.InstancedBufferAttribute;
  private readonly along: T.InstancedBufferAttribute;
  private readonly bulge: T.InstancedBufferAttribute;
  private readonly hue: T.InstancedBufferAttribute;
  private readonly max: number;
  private readonly z = new T.Vector3();
  private n = 0;

  constructor(time: F, max: number, ink: BladeInk) {
    const slot = (size: number) => new T.InstancedBufferAttribute(new Float32Array(max * size), size);
    this.max = max;
    this.shape = slot(4);
    this.centre = slot(3);
    this.along = slot(3);
    this.bulge = slot(3);
    this.hue = slot(1);
    const geo = new T.PlaneGeometry(1, 1, 48, 5).translate(0, 0.5, 0);
    geo.setAttribute('aBlade', this.shape).setAttribute('aCentre', this.centre);
    geo.setAttribute('aAlong', this.along).setAttribute('aBulge', this.bulge).setAttribute('aHue', this.hue);
    this.mesh = new T.InstancedMesh(geo, skin(time, ink), max);
    this.mesh.frustumCulled = false;
    showInstances(this.mesh, 0);
  }

  /** A crescent whose two points lie `long` metres apart, from `from` along unit `way`; it bulges towards `out` through
   *  `arc` radians, `wide` metres across. `age` 0..1 tears it up; `hue` is
   *  for the ink. */
  push(
    from: T.Vector3,
    way: T.Vector3,
    out: T.Vector3,
    long: number,
    arc: number,
    wide: number,
    age: number,
    hue = 0,
  ): void {
    if (this.n >= this.max || long < 0.05 || age >= 1) return;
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
    this.hue.setX(n, hue);
    this.n++;
  }

  end(): void {
    showInstances(this.mesh, this.n);
    for (const a of [this.shape, this.centre, this.along, this.bulge, this.hue]) uploadFirst(a, this.n * a.itemSize);
    this.n = 0;
  }
}
