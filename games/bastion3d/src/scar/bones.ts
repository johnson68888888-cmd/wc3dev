// Bones the Mourning Father drives up out of the ground: old ivory, fouled with blood and earth towards the root.
import { fbm, showInstances, snoise, uploadFirst } from '@wc3dev/render';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, float, mix, positionGeometry, positionLocal, smoothstep, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { SCAR_CAP } from '../data/scars.ts';
import { ossuary } from '../fx/ritual-forms.ts';

/** The curved fang of the old rite with its faces welded, so light runs round it. */
function smoothFang(): T.BufferGeometry {
  const raw = ossuary();
  raw.deleteAttribute('normal');
  raw.deleteAttribute('uv');
  const geo = mergeVertices(raw, 1e-3);
  geo.computeVertexNormals();
  raw.dispose();
  return geo;
}

export class Bones {
  readonly mesh: T.InstancedMesh;
  private readonly gore = new T.InstancedBufferAttribute(new Float32Array(SCAR_CAP.bone * 2), 2);
  private readonly piece = new T.Object3D();
  private n = 0;

  constructor() {
    const geo = smoothFang();
    geo.setAttribute('aGore', this.gore);
    this.mesh = new T.InstancedMesh(geo, this.skin(), SCAR_CAP.bone);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.piece.rotation.order = 'YXZ';
    showInstances(this.mesh, 0);
  }

  private skin(): T.MeshStandardNodeMaterial {
    const mat = new T.MeshStandardNodeMaterial({ side: T.DoubleSide });
    const data = attribute<'vec2'>('aGore', 'vec2');
    const p = positionGeometry.mul(vec3(1.4, 3.2, 1.4)).add(data.y);
    const grain = snoise(p.mul(vec3(5.2, 0.8, 5.2)));
    const pit = fbm(p.mul(2.3));
    const h = positionGeometry.y;
    const old = mix(vec3(0.2, 0.145, 0.088), vec3(0.56, 0.48, 0.35), smoothstep(-0.35, 0.5, pit.add(h.mul(0.5))));
    const dry = old.mul(grain.mul(0.16).add(0.92)).mul(smoothstep(-0.75, -0.1, pit).mul(0.45).add(0.55));
    const run = smoothstep(0.1, -0.16, h.sub(data.x.mul(0.62)).add(grain.mul(0.1)).add(pit.mul(0.26)));
    mat.colorNode = mix(dry, vec3(0.1, 0.006, 0.006), run.mul(0.92));
    mat.roughnessNode = mix(float(0.72), float(0.24), run);
    mat.positionNode = positionLocal.add(vec3(grain, 0, pit).mul(0.07));
    return mat;
  }

  /** A bone rooted at (x, y, z), `r` thick and `h` tall; `gore` 0..1 is how far up the blood reaches. */
  push(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    yaw: number,
    pitch: number,
    roll: number,
    gore: number,
  ): void {
    if (this.n >= SCAR_CAP.bone || h <= 0.02) return;
    const { piece } = this;
    piece.position.set(x, y, z);
    piece.scale.set(r, h, r);
    piece.rotation.set(pitch, yaw, roll);
    piece.updateMatrix();
    piece.matrix.toArray(this.mesh.instanceMatrix.array, this.n * 16);
    this.gore.setXY(this.n++, gore, (Math.abs(x) * 3.7 + Math.abs(z) * 1.9) % 17);
  }

  end(): void {
    showInstances(this.mesh, this.n);
    uploadFirst(this.gore, this.n * 2);
    this.n = 0;
  }
}
