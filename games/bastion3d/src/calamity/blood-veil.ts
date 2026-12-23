// A veil of blood that falls from a ring overhead: one torn liquid sheet with folds, open in places, and flung outwards
// when it has done its work.
import { fbm, snoise } from '@wc3dev/render';
import { Fn, mix, normalView, positionLocal, smoothstep, uniform, uv, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../render/uniforms.ts';

type U = ReturnType<typeof uniform<'float', number>>;
export class BloodVeil {
  readonly mesh: T.Mesh;
  private readonly fell: U = uniform(0);
  private readonly out: U = uniform(0);

  constructor() {
    const folds = 26;
    const geo = new T.CylinderGeometry(0.86, 1, 1, 208, 30, true);
    geo.translate(0, 0.5, 0);
    const at = geo.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
      const turn = Math.atan2(x, z);
      const deep = 0.07 * Math.sin(turn * folds) + 0.05 * Math.sin(turn * 11 + 2) + 0.03 * Math.sin(turn * 47 + y * 3);
      const k = 1 + deep * (0.35 + 0.9 * (1 - y));
      at.setXYZ(i, x * k, y, z * k);
    }
    geo.computeVertexNormals();
    this.mesh = new T.Mesh(geo, this.ink());
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }
  private ink(): T.Material {
    const m = new T.MeshStandardNodeMaterial({ roughness: 0.2, metalness: 0, side: T.DoubleSide });
    const p = uv();
    const h = p.y;
    const round = vec3(positionLocal.x, 0, positionLocal.z).normalize();
    const down = GU.uTime.mul(1.9);
    const flow = fbm(vec3(round.x.mul(9), h.mul(2.2).add(down), round.z.mul(9)));
    const fine = snoise(vec3(round.x.mul(24), h.mul(3).add(down.mul(1.6)), round.z.mul(24)));
    m.maskNode = Fn(() => {
      const lip = snoise(vec3(round.x.mul(7), 3, round.z.mul(7)))
        .mul(0.16)
        .add(fine.mul(0.05));
      const hangs = h.add(lip).greaterThan(this.fell.mul(1.4).oneMinus());
      const torn = flow.mul(0.7).add(fine.mul(0.3)).greaterThan(this.out.mul(1.5).sub(0.42));
      // slits, so that what goes on behind it can be seen
      const slit = snoise(vec3(round.x.mul(4.6), h.mul(0.35).add(GU.uTime.mul(0.12)), round.z.mul(4.6)));
      return hangs.and(torn).and(slit.add(fine.mul(0.12)).lessThan(0.3));
    })();
    const thick = smoothstep(-0.4, 0.5, flow);
    m.colorNode = mix(vec3(0.06, 0.001, 0.003), vec3(0.3, 0.004, 0.01), thick);
    const edge = normalView.z.abs().oneMinus();
    m.emissiveNode = vec3(0.16, 0.002, 0.005).mul(edge.mul(edge).add(thick.mul(0.35)));
    return m;
  }
  /** Hung `r` metres wide and `high` over (x, y, z); `fell` 0..1 how far it has come down, `out` 0..1 how far flung. */
  put(x: number, y: number, z: number, r: number, high: number, fell: number, out: number): void {
    const { mesh } = this;
    mesh.visible = fell > 0.01 && out < 0.98;
    mesh.position.set(x, y, z);
    mesh.scale.set(r, high, r);
    this.fell.value = fell;
    this.out.value = out;
  }
}
