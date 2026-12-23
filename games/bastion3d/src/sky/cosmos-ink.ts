// The night the emperor carries: a floor that has become sky, a lens where space is pressed together, a small
// sun. All of it lies in the world and ends at its own rim.
import { fbm, snoise, sstep } from '@wc3dev/render';
import {
  cameraPosition,
  cos,
  Discard,
  Fn,
  float,
  floor,
  fract,
  length,
  mix,
  normalView,
  normalWorld,
  positionGeometry,
  positionWorld,
  screenUV,
  sin,
  smoothstep,
  uniform,
  vec2,
  vec3,
  vec4,
  viewportSharedTexture,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { groundSheet } from '../fx/ground-sheet.ts';

type F = T.Node<'float'>;
type V2 = T.Node<'vec2'>;
type V3 = T.Node<'vec3'>;
export type Dial = ReturnType<typeof uniform<'vec4', T.Vector4>>;
export const vec4Dial = (): Dial => uniform(new T.Vector4());

const toss = (p: V2, k: number): F => fract(sin(p.dot(vec2(127.1 + k, 311.7 - k))).mul(43758.5453));
/** One sheet of stars: a point of light in some cells of a grid. */
function stars(p: V2, few: number, time: F): F {
  const cell = floor(p);
  const at = vec2(toss(cell, 1), toss(cell, 5)).mul(0.7).add(0.15);
  const far = length(fract(p).sub(at));
  const big = toss(cell, 9);
  const on = big.greaterThan(few).select(float(1), float(0));
  const beat = sin(time.mul(big.mul(5).add(2)).add(big.mul(40)))
    .mul(0.25)
    .add(0.8);
  return smoothstep(0, big.sub(few).mul(0.16).add(0.035), far).oneMinus().mul(on).mul(beat);
}
/** The sky as it lies `p` below or behind: dust lanes and three depths of stars. */
export function heaven(p: V2, slip: V2, time: F): V3 {
  const deep = p.add(slip.mul(9));
  const cloud = fbm(vec3(deep.mul(0.11), 3))
    .mul(0.5)
    .add(0.5);
  const lane = smoothstep(0.42, 0.85, cloud);
  const veil = mix(vec3(0.004, 0.008, 0.03), vec3(0.03, 0.12, 0.46), lane).add(
    vec3(0.2, 0.05, 0.36).mul(
      smoothstep(
        0.5,
        0.95,
        fbm(vec3(deep.mul(0.17), 8))
          .mul(0.5)
          .add(0.5),
      ),
    ),
  );
  const points = stars(p.add(slip.mul(3)).mul(1.15), 0.72, time)
    .mul(1.7)
    .add(stars(p.add(slip.mul(7)).mul(1.9), 0.7, time).mul(1.05))
    .add(stars(p.add(slip.mul(14)).mul(2.7), 0.66, time).mul(0.55));
  return veil.add(vec3(0.85, 1.05, 1.5).mul(points));
}
const look = (): V3 => positionWorld.sub(cameraPosition).normalize();

/** The ground turned to night round `at` (x, z, radius, darkness); `mood`: x stars, y swirl, z glow of the rim. */
export function nightFloor(
  at: Dial,
  mood: Dial,
  corner: ReturnType<typeof uniform<'vec2', T.Vector2>>,
  time: F,
): T.Mesh {
  return groundSheet(40, corner, (p) =>
    Fn(() => {
      const q = p.sub(at.xy).div(at.z.max(0.01)).toVar();
      const d = length(q);
      const n = snoise(vec3(q.div(d.max(0.01)).mul(6.5), time.mul(0.6)));
      const rim = d.add(n.mul(0.022));
      Discard(rim.greaterThan(1.04));
      const turn = d.oneMinus().max(0).pow(1.6).mul(mood.y);
      const [c, s] = [cos(turn), sin(turn)];
      const wound = vec2(q.x.mul(c).sub(q.y.mul(s)), q.x.mul(s).add(q.y.mul(c))).mul(at.z);
      const eye = look();
      const slip = eye.xz.div(eye.y.abs().max(0.35));
      const inside = sstep(1, 0.86, rim);
      const edge = sstep(0.05, 0, rim.sub(0.97).abs()).add(sstep(0.2, 0, rim.sub(0.95).abs()).mul(0.22));
      const light = heaven(wound, slip, time)
        .mul(mood.x)
        .mul(inside)
        .add(vec3(0.16, 0.6, 1.9).mul(edge).mul(mood.z));
      return vec4(light.mul(smoothstep(0, 0.2, at.w)), inside.mul(at.w));
    })(),
  );
}
/** Where space is pressed together: what lies behind is drawn round a black heart with a burning edge.
 *  `life`: x the weight 0..1, y seconds, z heat of the edge. */
export function lensInk(life: Dial): T.MeshBasicNodeMaterial {
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  m.colorNode = Fn(() => {
    const facing = normalWorld.dot(look().negate()).clamp(0, 1);
    // distance from the middle as it is seen: 0 the heart, 1 the rim
    const b = facing.mul(facing).oneMinus().max(0).sqrt();
    const way = normalView.xy;
    const hold = b.oneMinus().pow(1.4).mul(life.x);
    const twist = hold.mul(2.6);
    const [c, s] = [cos(twist), sin(twist)];
    const bent = vec2(way.x.mul(c).sub(way.y.mul(s)), way.x.mul(s).add(way.y.mul(c)));
    const behind = viewportSharedTexture(screenUV.sub(bent.mul(vec2(0.1, -0.16)).mul(hold))).rgb;
    const heart = life.x.mul(0.34);
    const dark = smoothstep(heart.mul(0.92), heart.mul(1.1), b);
    const angle = way.y.atan(way.x);
    const grain = snoise(vec3(vec2(cos(angle.sub(life.y.mul(5))), sin(angle.sub(life.y.mul(5)))).mul(2.4), b.mul(9)));
    const ring = sstep(0.045, 0, b.sub(heart.mul(1.16)).abs());
    const halo = b.sub(heart.mul(1.16)).max(0).mul(-9).exp().mul(grain.mul(0.45).add(0.6));
    const hot = mix(vec3(0.16, 0.6, 2), vec3(1.7, 1.9, 2.3), ring);
    const light = hot
      .mul(ring.mul(1.5).add(halo.mul(0.55)))
      .mul(life.z)
      .mul(sstep(1, 0.75, b));
    return vec4(behind.mul(dark).add(light.mul(dark.mul(0.75).add(0.25))), 1);
  })() as T.Node<'vec4'>;
  return m;
}
/** The little sun: boiling plasma that turns with its ball, drawn out into bands when it whirls. `life`: x seconds,
 *  y heat, z 0..1 of it gone, w how fast it whirls. */
export function sunInk(life: Dial): T.MeshBasicNodeMaterial {
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  m.colorNode = Fn(() => {
    const facing = normalWorld.dot(look().negate()).clamp(0, 1);
    const own = positionGeometry.normalize();
    const p = own.mul(mix(vec3(2.6), vec3(5.5, 1.3, 1.3), life.w));
    const flow = fbm(p.add(vec3(0, life.x.mul(0.35), 0))).toVar();
    const cell = fbm(
      p
        .mul(2.3)
        .add(flow.mul(1.9))
        .sub(vec3(life.x.mul(0.5), 0, 0)),
    );
    const hot = smoothstep(-0.3, 0.55, flow.mul(0.75).add(cell.mul(0.75)));
    const crust = mix(vec3(0.42, 0.07, 0.01), vec3(1.7, 0.62, 0.1), smoothstep(0, 0.45, hot));
    const skin = mix(crust, vec3(2.5, 1.95, 1.15), smoothstep(0.4, 0.95, hot)).mul(life.y);
    const rim = facing.oneMinus().pow(2.4);
    const light = skin.add(vec3(1.9, 1.1, 0.42).mul(rim).mul(life.y));
    const thin = smoothstep(life.z.sub(0.15), life.z.add(0.15), rim.mul(0.75).add(hot.mul(0.25)).add(0.001));
    return vec4(light, mix(float(1), thin.mul(life.z.oneMinus()), smoothstep(0, 0.05, life.z)));
  })() as T.Node<'vec4'>;
  return m;
}
