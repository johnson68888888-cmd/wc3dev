// Walls of magic: a skin of hexagons on part of a ball, all but unseen until something strikes it; the rim it stands on
// shows how far it reaches.
import { snoise, sstep } from '@wc3dev/render';
import {
  cameraPosition,
  Fn,
  float,
  fract,
  normalWorld,
  positionLocal,
  positionWorld,
  smoothstep,
  uniform,
  uniformArray,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { groundY } from '../world/heights.ts';
import { glowing } from './inks.ts';
import { REALM } from './realm.ts';
import { WARDS, type Ward } from './wards.ts';

const DENTS = 8;
const MOST_WALLS = 6;
function cells(p: T.Node<'vec2'>): T.Node<'float'> {
  const s = vec2(1, 1.7320508);
  const a = fract(p.div(s)).sub(0.5).mul(s);
  const b = fract(p.div(s).add(0.5)).sub(0.5).mul(s);
  const q = a.dot(a).lessThan(b.dot(b)).select(a, b).abs();
  return float(0.5).sub(q.x.max(q.dot(vec2(0.5, 0.8660254))));
}
class Wall {
  readonly mesh: T.Mesh;
  readonly dents = Array.from({ length: DENTS }, () => new T.Vector4(0, 1, 0, 9));
  /** x: yaw, y: half width in radians, z: how far it stands 0..1, w: seconds. */
  readonly life = uniform(new T.Vector4());
  readonly hue = uniform(new T.Vector3());

  constructor() {
    const dents = uniformArray<'vec4'>(this.dents, 'vec4');
    const ink = Fn(() => {
      const { x: yaw, y: half, z: up, w: time } = this.life;
      const p = positionLocal.normalize().toVar();
      const off = p.x.atan(p.z).sub(yaw).toVar();
      const turn = off.sin().atan(off.cos()).abs();
      const side = sstep(0.03, -0.03, turn.sub(half.mul(up)));
      const edge = cells(vec2(p.x.atan(p.z).mul(6), p.y.asin().mul(6.6)));
      const line = sstep(0.07, 0.01, edge);
      const eye = cameraPosition.sub(positionWorld).normalize();
      const graze = normalWorld.dot(eye).abs().min(1).oneMinus();
      const struck = float(0).toVar();
      for (let k = 0; k < DENTS; k++) {
        const d = dents.element(k) as unknown as T.Node<'vec4'>;
        const far = p.sub(d.xyz).length();
        const age = d.w;
        const wave = far
          .sub(age.mul(1.1))
          .abs()
          .mul(-13)
          .exp()
          .mul(sstep(0.8, 0, age));
        const spot = far
          .mul(-5.5)
          .exp()
          .mul(sstep(0.5, 0, age))
          .mul(0.9);
        struck.addAssign(wave.mul(0.7).add(spot));
      }
      const foot = p.y.mul(-26).exp().mul(0.7);
      const rim = turn
        .sub(half.mul(up))
        .abs()
        .mul(-22)
        .exp()
        .mul(half.lessThan(3.2).select(float(1), float(0)))
        .mul(0.9);
      const shimmer = snoise(p.mul(4).add(vec3(0, time.mul(0.5), 0)))
        .mul(0.5)
        .add(0.5);
      const calm = graze.pow(3).mul(0.32).add(line.mul(0.05).mul(shimmer)).add(foot.mul(0.55)).add(rim);
      const power = calm
        .add(struck.mul(line.mul(1.5).add(0.3)))
        .mul(side)
        .mul(smoothstep(0, 0.02, p.y));
      const light = this.hue.mul(power).add(vec3(0.9).mul(struck.mul(line)).mul(side).mul(0.7));
      return vec4(light, power.mul(0.12).min(0.4));
    })();
    this.mesh = new T.Mesh(new T.SphereGeometry(1, 72, 30, 0, Math.PI * 2, 0, Math.PI / 2), glowing(ink));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
  }
  show(w: Ward, now: number): void {
    const y = groundY(w.x, w.z);
    this.mesh.visible = true;
    this.mesh.position.set(w.x, y, w.z);
    this.mesh.scale.setScalar(w.r);
    const up = Math.min(1, (now - w.from) / 0.25) * Math.min(1, Math.max(0, (w.until - now) / 0.3));
    this.life.value.set(w.yaw, w.half > 3 ? 3.3 : w.half, w.half > 3 ? 1 : up, now);
    // a tower's barrier stands over a town for minutes: faint, until something strikes it
    if (w.half > 3) this.hue.value.set(0.35, 1.25, 0.95).multiplyScalar(w.who ? 1 : 0.32);
    else this.hue.value.set(0.75, 0.5, 1.9);
    for (const d of this.dents) d.w = 9;
    let k = 0;
    for (const s of REALM.signs) {
      const age = now - s.at;
      if (s.kind !== 'dent' || age < 0 || age > 0.8 || s.path[0] !== w.x || s.path[2] !== w.z) continue;
      this.dents[k++ % DENTS].set((s.x - w.x) / w.r, (s.y - y) / w.r, (s.z - w.z) / w.r, age);
    }
  }
}
export class Walls {
  readonly group = new T.Group();
  private readonly all = Array.from({ length: MOST_WALLS }, () => new Wall());
  constructor() {
    this.group.add(...this.all.map((w) => w.mesh));
  }
  draw(now: number): void {
    for (const [k, w] of this.all.entries()) {
      const own = WARDS[k];
      // one that has stopped its last shot is broken, whoever still remembers it
      if (own && own.left > 0) w.show(own, now);
      else w.mesh.visible = false;
    }
  }
}
