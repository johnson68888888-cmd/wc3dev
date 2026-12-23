// Black glass, the fallen emperor's own stuff: the night sky as solid panes, in which the field behind is seen dimly
// and bent. A pane comes in pieces that fit; from the moment it breaks each piece flies, falls, lies, and sinks.
import { uploadFirst } from '@wc3dev/render';
import {
  attribute,
  cameraPosition,
  cos,
  cross,
  Fn,
  float,
  fract,
  mix,
  normalView,
  normalWorld,
  positionGeometry,
  positionWorld,
  screenUV,
  sin,
  smoothstep,
  transformNormalToView,
  varying,
  vec2,
  vec3,
  vec4,
  viewportSharedTexture,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { heaven } from '../sky/cosmos-ink.ts';
import { bladeGeometry, paneGeometry } from './obsidian-shape.ts';

type F = T.Node<'float'>;
type V3 = T.Node<'vec3'>;
type Vec = readonly [number, number, number];
/** `broken`: seconds since it broke, below 0 while it is whole. `crack` 0..1 how bright the cracks in it are. `heat` of
 *  its rims. `fling`: m/s its pieces leave with, the `side` of its face they go to. `round`: only what lies in a disc.
 *  `floor`: height the pieces come to lie at. */
export interface Glass {
  broken?: number;
  crack?: number;
  heat?: number;
  fling?: number;
  side?: number;
  round?: boolean;
  floor?: number;
  seed?: number;
}
const NAMES = ['aAt', 'aX', 'aY', 'aLook'] as const;
const chance = (a: F, k: number): F => fract(sin(a.mul(91.7).add(k * 17.3)).mul(4375.85));
/** v turned by `a` about the unit vector `k`. */
const turned = (v: V3, k: V3, a: F): V3 => {
  const [c, s] = [cos(a), sin(a)];
  return v
    .mul(c)
    .add(cross(k, v).mul(s))
    .add(k.mul(k.dot(v)).mul(c.oneMinus()));
};
/** Where a point of the glass is, and its face, both in the world. */
function flown(): { place: V3; face: V3 } {
  const at = attribute<'vec4'>('aAt', 'vec4');
  const x = attribute<'vec4'>('aX', 'vec4');
  const y = attribute<'vec4'>('aY', 'vec4');
  const own = attribute<'vec4'>('aLook', 'vec4');
  const cell = attribute<'vec4'>('aCell', 'vec4');
  const p = positionGeometry;
  const n = attribute<'vec3'>('normal', 'vec3');
  const z = cross(x.xyz, y.xyz).normalize();
  // thickness, and whether only a disc of it is there, share a number: whole tens are the disc
  const round = own.y.greaterThan(5).select(float(1), float(0));
  const thick = own.y.sub(round.mul(10));
  const id = cell.z.add(own.x);
  const t = at.w.sub(chance(id, 1).mul(0.14)).max(0);
  const middle = at.xyz.add(x.xyz.mul(cell.x)).add(y.xyz.mul(cell.y));
  const away = x.xyz
    .normalize()
    .mul(chance(id, 2).sub(0.5))
    .add(y.xyz.normalize().mul(chance(id, 3).sub(0.5)))
    .mul(1.3)
    .add(z.mul(own.w.sign().mul(chance(id, 4).mul(0.9).add(0.35))))
    .add(vec3(0, chance(id, 5).mul(0.75).add(0.1), 0));
  const drag = t.mul(-1.5).exp().oneMinus().div(1.5);
  const fly = middle.add(away.mul(own.w.abs()).mul(drag)).sub(vec3(0, t.mul(t).mul(8.5), 0));
  const rest = own.z.add(chance(id, 6).mul(0.35));
  // it goes into the ground piece by piece
  const gone = smoothstep(chance(id, 7).mul(0.8).add(1.3), chance(id, 7).mul(0.8).add(2.3), t);
  const flying = smoothstep(0, 0.02, t);
  const height = mix(middle.y, fly.y.max(rest).sub(gone.mul(1.2)), flying);
  const k = vec3(chance(id, 8).sub(0.5), chance(id, 9).sub(0.5), chance(id, 10).sub(0.5)).normalize();
  const spin = t.mul(-2.1).exp().oneMinus().mul(chance(id, 11).mul(5).add(1.5));
  const off = x.xyz
    .mul(p.x.sub(cell.x))
    .add(y.xyz.mul(p.y.sub(cell.y)))
    .add(z.mul(p.z.mul(thick)));
  const kept = mix(float(1), cell.xy.length().lessThan(0.5).select(float(1), float(0)), round).mul(gone.oneMinus());
  const face = turned(x.xyz.normalize().mul(n.x).add(y.xyz.normalize().mul(n.y)).add(z.mul(n.z)).normalize(), k, spin);
  return { place: vec3(fly.x, height, fly.z).add(turned(off, k, spin).mul(kept)), face };
}
function glassInk(time: F): T.MeshBasicNodeMaterial {
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: true, side: T.DoubleSide });
  const { place, face } = flown();
  m.positionNode = place;
  m.normalNode = transformNormalToView(face);
  const x = attribute<'vec4'>('aX', 'vec4');
  const y = attribute<'vec4'>('aY', 'vec4');
  const cell = varying(attribute<'vec4'>('aCell', 'vec4'));
  const [crack, heat] = [varying(x.w), varying(y.w)];
  const p = positionGeometry;
  const flat = varying(attribute<'vec3'>('normal', 'vec3')).z.abs();
  const plane = varying(vec2(p.x.mul(x.xyz.length()), p.y.mul(y.xyz.length())));
  m.forceSinglePass = true;
  // not as its colour: the shadow pass would look at that, and there is no field behind to be seen from the sun
  m.outputNode = Fn(() => {
    const eye = positionWorld.sub(cameraPosition).normalize();
    const facing = normalWorld.dot(eye).abs().min(1);
    const graze = facing.oneMinus();
    const rim = graze.mul(graze).mul(graze);
    // the sky in the glass lies deep and slides as one goes round it
    const slip = vec2(eye.x.add(eye.z), eye.y).mul(0.6);
    const sky = heaven(plane.mul(0.62).add(cell.z.mul(0.9)), slip, time).mul(vec3(0.62, 0.3, 0.5));
    const behind = viewportSharedTexture(screenUV.add(normalView.xy.mul(0.09)))
      .rgb.max(0)
      .min(3);
    const depth = vec3(0.004, 0.003, 0.008)
      .add(behind.mul(vec3(0.13, 0.1, 0.17)))
      .add(sky.mul(sky.add(0.35)));
    // light glides over it as over still water
    const sweep = sin(plane.x.add(plane.y.mul(1.4)).mul(0.42).add(eye.x.mul(9)).add(eye.z.mul(7)).add(cell.z.mul(1.4)));
    const front = depth.add(vec3(0.34, 0.36, 0.5).mul(rim.mul(0.45).add(smoothstep(0.8, 1, sweep).mul(0.07))));
    // a crack is a hair of light, some of them brighter than others
    const hair = smoothstep(0.045, 0.008, cell.w).mul(chance(cell.z, 21).mul(0.85).add(0.15));
    const seep = smoothstep(0.3, 0, cell.w).mul(0.07);
    const cut = vec3(0.95, 0.92, 1.35)
      .mul(hair)
      .add(vec3(0.4, 0.16, 0.95).mul(seep))
      .mul(crack);
    // broken edges are clear violet stone, black in the depth and lit where they are thin
    const side = vec3(0.022, 0.006, 0.05)
      .add(vec3(0.13, 0.03, 0.36).mul(heat).mul(chance(cell.z, 22).mul(0.7).add(0.3)))
      .add(vec3(0.3, 0.3, 0.46).mul(rim.mul(0.6).add(smoothstep(0.55, 1, sweep).mul(0.25))));
    // lit along its two rims, dark between them
    const out = p.z.mul(p.z).mul(4);
    const thin = out.mul(out).mul(0.85).add(0.15);
    const ink = mix(side.mul(thin), front.add(cut), smoothstep(0.4, 0.7, flat));
    return vec4(ink.max(0).min(3), 1);
  })();
  return m;
}
/** One capped draw of glass of one shape. */
class GlassPool {
  readonly mesh: T.Mesh;
  private readonly geo: T.InstancedBufferGeometry;
  private readonly rows: T.InstancedBufferAttribute[];
  private readonly max: number;
  private n = 0;
  constructor(geo: T.InstancedBufferGeometry, max: number, ink: T.Material) {
    this.geo = geo;
    this.max = max;
    this.rows = NAMES.map((name) => {
      const a = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      geo.setAttribute(name, a);
      return a;
    });
    geo.instanceCount = 1;
    this.mesh = new T.Mesh(geo, ink);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.renderOrder = 2;
  }
  /** Its middle at `at`; `x` and `y` are its whole width and height as vectors. */
  put(at: Vec, x: Vec, y: Vec, thick: number, how: Glass = {}): void {
    const { broken = -1, crack = 0, heat = 0.5, fling = 6, side = 1, round = false, floor = -99, seed = 0 } = how;
    if (this.n >= this.max || broken > 3.3) return;
    const o = this.n++ * 4;
    const [a, b, c, d] = this.rows.map((r) => r.array);
    a.set([...at, Math.max(0, broken)], o);
    b.set([...x, crack], o);
    c.set([...y, heat], o);
    d.set([(seed % 97) / 97, thick + (round ? 10 : 0), floor, fling * side], o);
  }
  end(): void {
    this.mesh.visible = this.n > 0;
    this.geo.instanceCount = Math.max(1, this.n);
    for (const r of this.rows) uploadFirst(r, this.n * 4);
    this.n = 0;
  }
}
export class Obsidian {
  readonly group = new T.Group();
  readonly panes: GlassPool;
  readonly blades: GlassPool;
  constructor(time: F) {
    const ink = glassInk(time);
    this.panes = new GlassPool(paneGeometry(), 90, ink);
    this.blades = new GlassPool(bladeGeometry(), 260, ink);
    this.group.add(this.panes.mesh, this.blades.mesh);
  }
  /** A blade from its root at `p` along the unit vector `to`. */
  blade(p: Vec, to: Vec, long: number, wide: number, how: Glass = {}): void {
    if (long < 0.05) return;
    // its flat side lies across its way
    const flat = Math.hypot(to[0], to[2]);
    const across: Vec = flat > 0.05 ? [to[2] / flat, 0, -to[0] / flat] : [1, 0, 0];
    this.blades.put(
      [p[0] + (to[0] * long) / 2, p[1] + (to[1] * long) / 2, p[2] + (to[2] * long) / 2],
      [across[0] * wide, 0, across[2] * wide],
      [to[0] * long, to[1] * long, to[2] * long],
      wide * 0.4,
      how,
    );
  }
  end(): void {
    this.panes.end();
    this.blades.end();
  }
}
