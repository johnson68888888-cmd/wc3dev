// Rock thrown up by boss spells: Tripo schist in one instanced draw. Each piece carries its own heat, so slabs glow in
// their seams when they break through and go dark as they cool; a falling bolide burns on its leading face.
import { fbm, perMaterial, showInstances, sstep, uploadFirst, voronoiEdge } from '@wc3dev/render';
import { attribute, max, mix, normalWorld, positionGeometry, smoothstep, uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { blaze } from '../caldera/caldera-ink.ts';
import { prop } from '../render/prop.ts';
import { seep } from '../scar/ink.ts';

type F = T.Node<'float'>;
export type RockPiece = { geo: T.BufferGeometry; mat: T.MeshStandardMaterial };
/** The seams glow by heat 0..1: like lava, or in `aTint` for a `tinted` look; `glow` is a colour of its own. `shade`
 *  darkens the stone; `piece` is the Tripo prop thrown (schist when left out) or a mesh of its own. `dress` replaces
 *  the hot seams: it paints the material from the same 0..1 attribute; `src` is the piece's own material. A `great`
 *  stone,
 *  metres across, keeps its modelled surface and has finer seams. */
export interface RockLook {
  max: number;
  shade: number;
  tinted: boolean;
  piece?: string | RockPiece;
  great?: boolean;
  glow?: Glow;
  dress?: (mat: T.MeshStandardNodeMaterial, k: F, src: T.MeshStandardMaterial) => void;
}

type Glow = (k: F) => T.Node<'vec3'>;
const heat = attribute<'float'>('aHeat', 'float');
/** Where the bolides of the drawn pool fall, and whether its seams glow in `aTint`. */
const falling = perMaterial(uniform(new T.Vector3(0, -1, 0)), (m) => m.userData.fall as T.Vector3);
const tinted = perMaterial(uniform(0), (m) => +m.userData.tinted);
/** Both colours on one graph: a pool more is no shader more. */
const ember: Glow = (k) => mix(blaze(k), seep(attribute<'vec3'>('aTint', 'vec3'), k), tinted);
/** One graph per size of the stone. */
const graphs: T.Node<'vec3'>[] = [];
function seams(great: boolean): T.Node<'vec3'> {
  graphs[+great] ??= seamGraph(ember, great);
  return graphs[+great];
}
function seamGraph(glow: Glow, great: boolean): T.Node<'vec3'> {
  const p = positionGeometry.mul(great ? 3.6 : 2.1);
  const rough = fbm(p.mul(2.1));
  const seam = voronoiEdge(p.xy.add(p.z.mul(0.63)).add(rough.mul(0.5)));
  const crack = sstep(0.07, 0, seam)
    .mul(smoothstep(-0.1, 0.3, rough.add(heat.mul(0.3)).sub(0.2)))
    .mul(smoothstep(0.05, 0.6, heat));
  const face = smoothstep(-0.25, 0.95, normalWorld.dot(falling)).mul(smoothstep(1, 2, heat));
  // the melt under a slab lights whatever faces down to it
  const under = smoothstep(0.35, -0.7, normalWorld.y).mul(heat.min(1)).mul(0.3);
  const k = mix(max(crack.mul(heat.min(1)).mul(0.85), under), rough.mul(0.35).add(0.78), face);
  return glow(k)
    .mul(smoothstep(0.02, 0.25, k))
    .mul(1.5);
}

export class HotRock {
  readonly mesh: T.InstancedMesh;
  /** Where the bolides are falling, unit world vector. */
  readonly fall = new T.Vector3(0, -1, 0);
  private readonly look: RockLook;
  private readonly heat: T.InstancedBufferAttribute;
  private readonly tints: T.InstancedBufferAttribute | null = null;
  private readonly hue = new T.Color(0);
  private readonly piece = new T.Object3D();
  private n = 0;

  constructor(look: RockLook) {
    const { geo, mat } = typeof look.piece === 'object' ? look.piece : prop(look.piece ?? 'schist', 1);
    this.look = look;
    this.heat = new T.InstancedBufferAttribute(new Float32Array(look.max), 1);
    geo.setAttribute('aHeat', this.heat);
    // the common seams read it either way
    if (look.tinted || !(look.dress || look.glow)) {
      this.tints = new T.InstancedBufferAttribute(new Float32Array(look.max * 3), 3);
      geo.setAttribute('aTint', this.tints);
    }
    this.mesh = new T.InstancedMesh(geo, this.skin(mat), look.max);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.piece.rotation.order = 'YXZ';
  }

  private skin(src: T.MeshStandardMaterial): T.MeshStandardNodeMaterial {
    const mat = new T.MeshStandardNodeMaterial();
    mat.map = src.map;
    mat.normalMap = src.normalMap;
    mat.roughness = 0.94;
    mat.flatShading = !this.look.great; // fresh breaks have hard edges
    mat.color.copy(src.color).multiplyScalar(this.look.shade);
    if (this.look.dress) {
      this.look.dress(mat, heat, src);
      return mat;
    }
    mat.userData.fall = this.fall;
    mat.userData.tinted = this.look.tinted;
    const { glow, great = false } = this.look;
    mat.emissiveNode = glow ? seamGraph(glow, great) : seams(great);
    return mat;
  }
  /** `aTint` of the pieces pushed next, for a `tinted` look. */
  tint([r, g, b]: readonly [number, number, number]): void {
    this.hue.setRGB(r, g, b);
  }

  /** A piece at world (x, y, z): size along its own axes, turned, pitched and rolled; `heat` 0..1, up to 2 burning. */
  push(
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    yaw: number,
    pitch: number,
    roll: number,
    heat: number,
  ): void {
    if (this.n >= this.look.max || sx <= 0.01) return;
    const { piece } = this;
    piece.position.set(x, y, z);
    piece.scale.set(sx, sy, sz);
    piece.rotation.set(pitch, yaw, roll);
    piece.updateMatrix();
    piece.matrix.toArray(this.mesh.instanceMatrix.array, this.n * 16);
    this.tints?.setXYZ(this.n, this.hue.r, this.hue.g, this.hue.b);
    this.heat.setX(this.n++, heat);
  }

  end(): void {
    showInstances(this.mesh, this.n);
    uploadFirst(this.heat, this.n);
    if (this.tints) uploadFirst(this.tints, this.n * 3);
    this.n = 0;
  }
}
