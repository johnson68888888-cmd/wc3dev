// The fire on the eclipsed god: a second skin over his wings that burns off them upwards. It is posed by his own bones,
// so it goes wherever they go.
import { snoise } from '@wc3dev/render';
import {
  Fn,
  mix,
  normalLocal,
  normalView,
  positionGeometry,
  positionLocal,
  positionViewDirection,
  smoothstep,
  uniform,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../render/uniforms.ts';

export class WingFire {
  /** x: how hard it burns 0..1, y: one metre in the measure of his mesh. */
  private readonly life = uniform(new T.Vector2(0, 0.06));
  private readonly skins: { skin: T.SkinnedMesh; over: T.SkinnedMesh }[] = [];
  private readonly size = new T.Vector3();

  constructor(root: T.Object3D) {
    const over: T.SkinnedMesh[] = [];
    root.traverse((o) => {
      if (o instanceof T.SkinnedMesh && o.layers.isEnabled(0)) over.push(o);
    });
    const ink = this.ink();
    for (const o of over) {
      const skin = new T.SkinnedMesh(o.geometry, ink);
      skin.bind(o.skeleton, o.bindMatrix);
      skin.frustumCulled = false;
      skin.renderOrder = 4;
      o.parent?.add(skin);
      skin.position.copy(o.position);
      skin.quaternion.copy(o.quaternion);
      skin.scale.copy(o.scale);
      this.skins.push({ skin, over: o });
    }
  }
  private ink(): T.Material {
    const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, fog: false });
    m.blending = T.AdditiveBlending;
    const { life } = this;
    const p = positionGeometry;
    // the outer half of his wings; his body stays black
    const wing = smoothstep(2.2, 5.5, p.z.abs()).max(smoothstep(-1.1, -2.4, p.x).mul(0.6));
    const lick = snoise(p.mul(vec3(0.75, 0.42, 0.75)).sub(vec3(0, GU.uTime.mul(1.5), 0)))
      .mul(0.65)
      .add(snoise(p.mul(vec3(1.9, 1.05, 1.9)).sub(vec3(3, GU.uTime.mul(2.8), 0))).mul(0.35));
    const tongue = smoothstep(-0.15, 0.85, lick).mul(wing).mul(life.x);
    m.positionNode = positionLocal
      .add(normalLocal.mul(life.y.mul(tongue.mul(0.25).add(0.05))))
      .add(vec3(-0.35, 1, 0).mul(life.y).mul(tongue).mul(2.1));
    const [high, where] = [varying(tongue), varying(wing)];
    m.colorNode = Fn(() => {
      const torn = snoise(p.mul(vec3(1.1, 0.42, 1.1)).sub(vec3(0, GU.uTime.mul(1.6), 5)))
        .mul(0.5)
        .add(0.5);
      // it glows towards the tips and burns where the wing turns away: tongues over an edge, no spots on its face
      const graze = normalView.dot(positionViewDirection).abs().min(1).oneMinus();
      const edge = graze.mul(graze).mul(torn.mul(1.1).add(0.25));
      const heat = where
        .mul(where)
        .mul(edge.add(torn.mul(0.12)).add(0.05))
        .mul(high.mul(-0.45).add(1));
      const tint = mix(vec3(0.75, 0.13, 0.01), vec3(1.9, 1.0, 0.32), heat.mul(1.6).min(1));
      return vec4(tint.mul(heat).mul(1.35).mul(life.x), 1);
    })();
    return m;
  }
  /** Goes towards `burn` 0..1. */
  show(burn: number, dt: number): void {
    const { x } = this.life.value;
    const now = x + (burn - x) * (1 - Math.exp(-dt * (burn > x ? 5 : 3)));
    for (const { skin, over } of this.skins) {
      skin.visible = over.visible && now > 0.02;
      if (skin.visible) this.life.value.set(now, 1 / this.size.setFromMatrixScale(over.matrixWorld).y);
    }
    this.life.value.x = now;
  }
}
