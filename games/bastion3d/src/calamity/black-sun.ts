// The black sun of the eclipsed god: a disc of night behind his head with the corona streaming from its rim. It hangs
// on him, always beyond him as one looks, so that he stands black against it.
import { fbm, snoise } from '@wc3dev/render';
import { cos, Fn, length, mix, positionWorld, sin, smoothstep, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import * as T from 'three/webgpu';
import { camera } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';

/** Radius of the disc in shares of the half width of the whole picture. */
const DISC = 0.33;
/** Half the width of the whole picture as he carries it, metres. */
const CARRIED = 13.5;
/** Seconds of his waking: it swells out of his chest, has closed over him, gathers itself, leaps behind him. */
export const WAKES = { swells: 0.42, shut: 0.95, gathers: 1.5, leaps: 1.78, there: 2.2 } as const;
const OVER = 12;
const soft = (u: number): number => u * u * (3 - 2 * u);
const within = (t: number, a: number, b: number): number => Math.min(1, Math.max(0, (t - a) / (b - a)));

export class BlackSun {
  readonly group = new T.Group();
  private readonly mesh: T.Mesh;
  /** The dark body itself, while it is round him and not behind him. */
  private readonly orb = new T.Mesh(
    new T.SphereGeometry(1, 64, 40),
    new T.MeshBasicNodeMaterial({ color: 0, fog: false }),
  );
  private readonly middle = new T.Vector3();
  /** x: how much of it is there 0..1, y: how hard it burns. */
  private readonly life = uniform(new T.Vector2());
  /** World height at which its fire goes out against the ground. */
  private readonly floor = uniform(-99);
  private readonly away = new T.Vector3();

  constructor() {
    this.mesh = new T.Mesh(new T.PlaneGeometry(2, 2), this.ink());
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.group.add(this.mesh, this.orb);
    this.hide();
  }
  private ink(): T.Material {
    const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
    m.blending = T.CustomBlending;
    m.blendSrc = T.OneFactor;
    m.blendDst = T.OneMinusSrcAlphaFactor;
    const { life } = this;
    m.colorNode = Fn(() => {
      const p = uv().sub(0.5).mul(2).toVar();
      const d = length(p).toVar();
      const way = p.div(d.max(0.001));
      const out = d.sub(DISC).max(0).toVar();
      // it turns slowly, and each streamer flows outwards
      const [c, s] = [cos(GU.uTime.mul(0.06)), sin(GU.uTime.mul(0.06))];
      const dir = vec2(way.x.mul(c).sub(way.y.mul(s)), way.x.mul(s).add(way.y.mul(c)));
      const flow = fbm(vec3(dir.mul(2.3), out.mul(1.8).sub(GU.uTime.mul(0.32))));
      const comb = snoise(vec3(dir.mul(8), out.mul(1.3).sub(GU.uTime.mul(0.5))))
        .mul(0.5)
        .add(0.5);
      const reach = flow.mul(0.6).add(0.55).max(0.12).mul(life.y.mul(0.35).add(0.75));
      const above = positionWorld.y.sub(this.floor);
      const veil = out.div(reach.mul(0.62)).oneMinus().max(0);
      const dark = smoothstep(DISC + 0.006, DISC - 0.006, d);
      const streams = veil
        .mul(veil)
        .mul(comb.mul(0.65).add(0.35))
        .mul(dark.oneMinus())
        .mul(smoothstep(0.5, 10, above));
      const rim = smoothstep(0.05, 0, out).mul(smoothstep(DISC - 0.022, DISC, d));
      const near = out
        .mul(-15)
        .exp()
        .mul(smoothstep(DISC - 0.01, DISC + 0.005, d));
      const gold = mix(vec3(0.62, 0.17, 0.02), vec3(1.9, 1.05, 0.36), veil);
      const light = gold
        .mul(streams)
        .mul(0.85)
        .add(
          vec3(2.5, 1.95, 1.2)
            .mul(rim.mul(0.8).add(near.mul(0.32)))
            .mul(smoothstep(0, 5, above)),
        )
        .mul(life.y.mul(0.5).add(0.5))
        .mul(smoothstep(1, 0.8, d));

      return vec4(light.mul(life.x), dark.add(streams.mul(0.35)).mul(life.x));
    })();
    return m;
  }
  /** Behind the point `at`; `there` 0..1, `burn` 0.5..3. */
  show(at: T.Vector3, there: number, burn: number): void {
    this.orb.visible = false;
    this.floor.value = -99;
    this.mesh.visible = there > 0.01;
    if (!this.mesh.visible) return;
    const { mesh, away } = this;
    away.copy(at).sub(camera.position);
    away.y *= 0.35;
    mesh.position.copy(at).addScaledVector(away.normalize(), 4.5);
    mesh.quaternion.copy(camera.quaternion);
    mesh.scale.setScalar(CARRIED * (0.35 + 0.65 * there));
    this.life.value.set(there, burn);
  } /** `t` seconds into his waking: out of the chest at `at` over him who stands at (x, y, z), then behind him. */
  swallow(t: number, at: T.Vector3, x: number, y: number, z: number): void {
    const { mesh, orb, middle, away } = this;
    orb.visible = mesh.visible = t > WAKES.swells;
    if (!orb.visible) return;
    const grown = within(t, WAKES.swells, WAKES.shut);
    const back = soft(within(t, WAKES.leaps, WAKES.there));
    const drawn = within(t, WAKES.gathers, WAKES.leaps);
    const full = OVER * (1 - (1 - grown) ** 3) * (1 - 0.16 * drawn ** 2) + 0.12 * Math.sin(t * 40) * drawn;
    // it starts at his chest, stands round all of him, and ends where he carries it
    this.floor.value = y - 14 * back;
    middle.copy(at).lerp(away.set(x, y + OVER, z), grown * (1 - back));
    away.copy(at).sub(camera.position);
    away.y *= 0.35;
    middle.addScaledVector(away.normalize(), 4.5 * back);
    const r = full + (CARRIED * DISC - full) * back;
    orb.position.copy(middle);
    orb.scale.setScalar(r * 0.995);
    mesh.position.copy(middle);
    mesh.quaternion.copy(camera.quaternion);
    mesh.scale.setScalar((r / DISC) * (1 + 0.02 * (1 - back)));
    this.life.value.set(Math.min(1, grown * 3), 0.45 + 0.35 * grown + 1.1 * drawn ** 2 * (1 - 0.6 * back));
  }
  hide(): void {
    this.orb.visible = this.mesh.visible = false;
  }
}
