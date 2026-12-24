// Pages as wide as the field: each turns about its hinge, bent by the air it pushes, and lies down on the ground it
// covers. The picture is on the side that ends up on top; on the other are lines of script, or the binding.
import { fbm, showInstances, snoise, sstep, uploadFirst } from '@wc3dev/render';
import {
  attribute,
  cameraPosition,
  cameraViewMatrix,
  float,
  max,
  min,
  mix,
  positionGeometry,
  positionWorld,
  select,
  smoothstep,
  texture,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../../render/uniforms.ts';
import { cornerHeight } from '../../world/corner-tex.ts';
import { arcanePiece } from '../files.ts';

/** Its pictures: two single pages, one spread over both halves of an open book, and the binding. */
export const SHEET = { winter: 0, thunder: 1, chapter: 2, binding: 3 } as const;
export interface Leaf {
  x: number;
  z: number;
  yaw: number;
  /** 1: from its hinge to her right, -1 to her left. */
  side: 1 | -1;
  /** 0 flat on its ground, PI flat on the other side of the hinge; how far the outer edge lags behind. */
  turn: number;
  bend: number;
  wide: number;
  long: number;
  sheet: number;
  heat: number;
  gone: number;
  /** Metres off its own plane. */
  lift: number;
}
type V4 = T.Node<'vec4'>;
export class Leaves {
  readonly mesh: T.InstancedMesh;
  private readonly rows: T.InstancedBufferAttribute[];
  private n = 0;

  constructor(most: number) {
    const geo = new T.PlaneGeometry(1, 1, 30, 22);
    geo.translate(0.5, 0, 0);
    this.rows = ['aSeat', 'aTurn', 'aLook'].map((name) => {
      const a = new T.InstancedBufferAttribute(new Float32Array(most * 4), 4);
      geo.setAttribute(name, a);
      return a;
    });
    this.mesh = new T.InstancedMesh(geo, paper(), most);
    for (let k = 0; k < most; k++) this.mesh.setMatrixAt(k, new T.Matrix4());
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    showInstances(this.mesh, 0);
  }
  put(l: Leaf): void {
    const [seat, turn, look] = this.rows;
    if (this.n >= seat.count || l.gone >= 1) return;
    seat.setXYZW(this.n, l.x, l.z, l.yaw, l.side);
    turn.setXYZW(this.n, l.turn, Math.abs(l.bend) < 0.02 ? 0.02 : l.bend, l.wide, l.long);
    look.setXYZW(this.n, l.sheet, l.heat, l.gone, l.lift);
    // showInstances reads the matrix, and a page needs none of its own
    this.mesh.instanceMatrix.array.set(ONE, this.n++ * 16);
  }
  end(): void {
    showInstances(this.mesh, this.n);
    for (const a of this.rows) uploadFirst(a, this.n * 4);
    this.n = 0;
  }
}
const ONE = new T.Matrix4().toArray();

function paper(): T.MeshStandardNodeMaterial {
  const { map } = arcanePiece('FOLIO').mat;
  if (!map) throw Error('The pages have no pictures');
  const seat = attribute<'vec4'>('aSeat', 'vec4');
  const own = attribute<'vec4'>('aTurn', 'vec4');
  const look = attribute<'vec4'>('aLook', 'vec4');
  const [u, v] = [positionGeometry.x, positionGeometry.y];
  // an arc of even bend, from the hinge outwards
  const k = own.y.div(own.z);
  const end = own.x.add(own.y.mul(u));
  const across = end.sin().sub(own.x.sin()).div(k).sub(end.sin().mul(look.w));
  const up = own.x.cos().sub(end.cos()).div(k).add(end.cos().mul(look.w));
  const [s, c] = [seat.z.sin(), seat.z.cos()];
  const right = vec3(c.negate(), 0, s).mul(seat.w);
  const along = v.mul(own.w);
  const x = seat.x.add(right.x.mul(across)).add(s.mul(along));
  const z = seat.y.add(right.z.mul(across)).add(c.mul(along));
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.78, metalness: 0, side: T.DoubleSide });
  m.positionNode = vec3(x, cornerHeight(vec2(x, z)).add(up).add(0.07), z);
  const plane = right
    .mul(end.sin().negate())
    .add(vec3(0, end.cos(), 0))
    .toVarying();
  const top = plane.dot(cameraPosition.sub(positionWorld)).greaterThan(0);
  m.normalNode = cameraViewMatrix.mul(vec4(plane.mul(select(top, float(1), float(-1))), 0)).xyz.normalize();
  Object.assign(m, skin(map, vec2(u, v.add(0.5)), seat.w, look, top));
  return m;
}
/** Lines of script and a thin gilt frame, on a loose leaf only. */
function writing(p: T.Node<'vec2'>, loose: T.Node<'float'>): Record<'script' | 'gilt', T.Node<'float'>> {
  const line = p.y.mul(64);
  const word = snoise(vec3(p.x.mul(60), line.floor().mul(7.3), 2));
  const margin = sstep(0.07, 0.1, p.x)
    .mul(sstep(0.93, 0.9, p.x))
    .mul(sstep(0.06, 0.08, p.y))
    .mul(sstep(0.94, 0.92, p.y));
  const script = sstep(0.34, 0.2, line.fract().sub(0.5).abs())
    .mul(sstep(-0.1, 0.12, word))
    .mul(margin)
    .mul(loose);
  const edge = max(p.x.sub(0.5).abs(), p.y.sub(0.5).abs());
  const gilt = sstep(0.462, 0.468, edge)
    .mul(sstep(0.48, 0.474, edge))
    .mul(loose);
  return { script, gilt };
}
function skin(
  map: T.Texture,
  p: T.Node<'vec2'>,
  side: T.Node<'float'>,
  look: V4,
  top: T.Node<'bool'>,
): Pick<T.MeshStandardNodeMaterial, 'colorNode' | 'emissiveNode' | 'maskNode'> {
  const cell = look.x;
  const whole = select(side.greaterThan(0), p.x, p.x.oneMinus());
  const at = select(cell.equal(SHEET.chapter), side.mul(p.x).mul(0.5).add(0.5), whole);
  const q = vec2(at, p.y.oneMinus()).mul(0.985).add(0.0075);
  const art = texture(map, vec2(cell.mod(2).add(q.x), cell.div(2).floor().add(q.y)).div(2)).rgb;
  // the other side of a turned page is the ground itself, with its grass and stones; that of a loose leaf is script
  const soil = fbm(vec3(p.mul(4), 5))
    .mul(0.5)
    .add(0.5);
  const grit = snoise(vec3(p.mul(46), 2))
    .mul(0.5)
    .add(0.5);
  const grass = smoothstep(0.42, 0.62, soil.add(grit.mul(0.1)));
  const earth = mix(vec3(0.15, 0.108, 0.07), vec3(0.075, 0.105, 0.035), grass).mul(grit.mul(1.1).add(1.1));
  const loose = cell.equal(SHEET.chapter).select(float(1), float(0));
  const { script, gilt } = writing(p, loose);
  // roots and torn turf along its edges, still wet with light
  const rimmed = min(min(p.x, p.x.oneMinus()), min(p.y, p.y.oneMinus())).add(grit.mul(0.02));
  const veins = sstep(0.045, 0.01, rimmed).mul(loose.oneMinus());
  const back = mix(earth, vec3(0.075, 0.06, 0.17), loose).add(vec3(0.34, 0.25, 0.12).mul(gilt));
  const pictured = top.or(cell.equal(SHEET.binding));
  const n = snoise(vec3(p.mul(5), 3))
    .mul(0.34)
    .add(snoise(vec3(p.mul(19), 8)).mul(0.16))
    .add(0.5);
  const left = n.sub(look.z.mul(1.1).sub(0.05));
  const burn = sstep(0.07, 0, left).mul(sstep(0, 0.04, look.z));
  const lit = mix(float(0.2), float(0.1), GU.uNight);
  return {
    colorNode: select(pictured, art.mul(0.95), back),
    emissiveNode: select(
      pictured,
      art.mul(lit).add(art.mul(art).mul(look.y)),
      vec3(0.2, 0.5, 1.5)
        .mul(veins)
        .mul(look.y)
        .add(
          vec3(0.62, 0.5, 1.7)
            .mul(script)
            .add(vec3(0.7, 0.45, 0.18).mul(gilt))
            .mul(look.y.mul(0.8).add(0.35)),
        ),
    ).add(vec3(0.5, 0.95, 1.9).mul(burn)),
    maskNode: left.greaterThan(max(float(0), float(0))),
  };
}
