// Resolve a fractured glass vault against scene depth without freezing or recolouring the rest of the battle.
import {
  abs,
  atan,
  cos,
  dot,
  exp,
  float,
  floor,
  fract,
  fwidth,
  getViewPosition,
  If,
  max,
  mix,
  screenUV,
  sin,
  smoothstep,
  sqrt,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import { Matrix4, type Node, type TextureNode, Vector3, Vector4 } from 'three/webgpu';
import { KNELL, TIME_BREAK } from '../data/father.ts';
import { hushGrade } from './hush-grade.ts';

type F = Node<'float'>;
type V3 = Node<'vec3'>;
export const timeLens = uniform(new Vector4());
export const timeClip = uniform(new Matrix4());
// Projected centre for the radial shock and ground elevation for the world-space mask.
export const timeOrigin = uniform(new Vector3());
// World position of the eye and signed elapsed seconds since the lock.
export const timeEye = uniform(new Vector4());
const luma = vec3(0.213, 0.715, 0.072);
const amber = vec3(1.91, 0.81, 0.22);
const silk = vec3(1.67, 1.5, 1.16);

function still(rgb: V3, r: F, height: F, pulse: F, silhouette: F): V3 {
  const raised = smoothstep(0.065, 0.69, height);
  const edge = raised.mul(0.21).add(0.024);
  // The glass gathers early, but the silver cast follows the actual stop, including an interrupted cast.
  const visible = smoothstep(-0.024, 0, timeEye.w).mul(smoothstep(0, 0.12, timeEye.w.sub(TIME_BREAK.lock)).oneMinus());
  const mask = smoothstep(edge.negate(), edge, r.sub(1)).oneMinus().mul(visible);
  const lum = dot(rgb, luma);
  const gold = smoothstep(0.084, 0.53, rgb.r.sub(rgb.b.mul(1.07))).mul(smoothstep(0.06, 0.51, lum));
  // Underexpose the terrain, burn bright silver into the subjects and leave the brass escapement in colour.
  const floorLight = vec3(0.23, 0.191, 0.26)
    .mul(lum)
    .add(vec3(0.005, 0.003, 0.01));
  const pearlescent = smoothstep(0.046, 0.38, lum).mul(vec3(0.62, 0.56, 0.49));
  const silver = vec3(0.62, 0.71, 0.84).mul(lum.mul(1.18)).add(pearlescent).add(rgb.mul(0.15));
  const value = mix(floorLight, silver.add(silk.mul(silhouette).mul(0.38)), raised);
  const afterimage = silk.mul(exp(lum.mul(-4))).mul(raised.mul(1.2).add(0.42));
  const ink = mix(mix(value, afterimage, pulse), rgb.mul(1.08), gold);
  const lip = abs(r.sub(0.996));
  const floor = exp(lip.mul(-148))
    .mul(1.3)
    .add(exp(lip.mul(-19)).mul(0.23))
    .mul(raised.oneMinus());
  return mix(rgb, ink, mask).add(amber.mul(floor).mul(timeLens.z));
}

// The pressure wave changes exposure and bends the reflection for a few frames, without changing simulation time.
function recoil(rgb: V3, scene: TextureNode, d: F, along: F, distance: F): V3 {
  const t = timeEye.w;
  const hit = t.sub(TIME_BREAK.lock);
  const fall = exp(abs(t).mul(-15)).add(exp(abs(hit).mul(-20)));
  const behind = smoothstep(0.12, 0.58, along).mul(smoothstep(-1.1, 0, distance.sub(along)));
  const kick = fall.mul(behind).mul(timeLens.z);
  const shade = smoothstep(0.46, 1.32, d).mul(smoothstep(1.72, 3.9, d).oneMinus());
  const out = rgb.mul(shade.mul(kick).mul(0.79).oneMinus()).toVar();
  const wave = mix(t.mul(5.3), hit.mul(6.5), smoothstep(0.28, 0.39, t)).add(1);
  const delta = d.sub(wave);
  const band = exp(abs(delta).mul(-6.2)).mul(kick);
  If(band.greaterThan(0.012), () => {
    const shift = screenUV.sub(timeOrigin.xy).clamp(-0.5, 0.5).mul(0.23).mul(band);
    const echo = scene.sample(screenUV.add(shift).clamp(0.001, 0.999)).level(float(0)).rgb;
    const red = scene.sample(screenUV.add(shift.mul(-0.68)).clamp(0.001, 0.999)).level(float(0)).r;
    const colour = vec3(red, echo.g, echo.b).add(amber.mul(exp(abs(delta).mul(-40))).mul(0.6));
    out.assign(mix(out, colour, band));
  });
  return out;
}

// Piecewise slopes give the fissures sharp corners. The same angular coordinates hold at every camera angle.
function cracks(a: F, y: F, d: F): V3 {
  const phase = sin(a.mul(3)).mul(0.16);
  const h = y.add(phase);
  const bends = abs(fract(h.mul(3.1)).sub(0.5))
    .mul(0.37)
    .add(abs(fract(h.mul(7.7)).sub(0.5)).mul(0.12));
  const line = a.mul(1.27324).add(phase).add(y.mul(0.53)).add(bends);
  const main = abs(fract(line).sub(0.5));
  const fork = abs(fract(line.add(h.mul(1.6))).sub(0.5));
  const light = exp(main.mul(-118))
    .add(exp(main.mul(-27)).mul(0.17))
    .add(exp(fork.mul(-139)).mul(smoothstep(0.13, 0.39, main).oneMinus()));
  const arrive = timeEye.w.add(0.05).mul(6.9);
  const breakAt = timeEye.w.sub(TIME_BREAK.lock).add(0.23).mul(4.6);
  const path = y.add(phase);
  const trace = smoothstep(-0.08, 0.12, arrive.sub(path));
  const flare = smoothstep(0.06, 0.67, d)
    .mul(0.65)
    .add(0.17)
    .add(smoothstep(-0.1, 0.21, breakAt.sub(path)));
  const colour = mix(silk, vec3(3.1, 0.38, 0.072), smoothstep(0, 1, breakAt));
  return colour
    .mul(light)
    .mul(trace)
    .mul(flare)
    .mul(smoothstep(0.81, 1.02, y).oneMinus());
}

// Intersect the view ray with the front of the shell. An intervening unit or tree cuts off the glass.
function vault(p: V3, ray: V3, foot: V3, along: F, d: F, pulse: F): V3 {
  const hit = foot.sub(ray.mul(sqrt(max(float(1).sub(d.mul(d)), 0))));
  const facing = smoothstep(-0.04, 0.035, dot(p.sub(hit), ray));
  const visible = facing
    .mul(smoothstep(-0.08, 0.07, hit.y))
    .mul(smoothstep(0, 0.24, along))
    .mul(timeLens.z);
  const a = atan(hit.z, hit.x);
  const tear = timeEye.w.sub(TIME_BREAK.lock).mul(5.4).saturate();
  const facet = a
    .mul(1.90986)
    .add(tear.mul(0.47))
    .add(hit.y.mul(1.48))
    .add(sin(a.mul(5)).mul(0.21));
  const arc = fract(facet);
  const stria = abs(fract(facet.mul(3).add(hit.y.mul(-8.2))).sub(0.5));
  const cut = exp(stria.mul(-58))
    .mul(0.27)
    .add(exp(arc.mul(-39)));
  const glaze = smoothstep(0.54, 1, d).mul(smoothstep(1, 1.026, d).oneMinus());
  const brilliancy = arc
    .mul(0.58)
    .add(sin(a.mul(7).add(hit.y.mul(6))).mul(0.23))
    .add(0.24);
  const rim = abs(d.sub(1));
  const lip = exp(rim.mul(-191))
    .mul(1.65)
    .add(exp(rim.mul(-29)).mul(0.43));
  const leaf = glaze.mul(cut.mul(1.16).add(arc.mul(0.19))).add(lip);
  return mix(amber, silk, arc)
    .mul(leaf)
    .mul(brilliancy)
    .add(
      cracks(a, hit.y, d).mul(
        glaze
          .mul(0.62)
          .add(0.72)
          .mul(smoothstep(0.96, 1, d).oneMinus()),
      ),
    )
    .mul(visible)
    .mul(pulse.mul(2).add(0.82))
    .mul(smoothstep(0, 0.25, arc.sub(tear)));
}

function fracture(rgb: V3, scene: TextureNode, p: V3, r: F): V3 {
  // Keep each slice anchored in world space when the camera turns.
  const split = timeLens.w;
  const sector = atan(p.z, p.x).mul(2.546479).add(r.mul(0.121)).add(0.47);
  const id = floor(sector);
  const side = sin(id.mul(78.13));
  const slice = abs(fract(sector).sub(0.5));
  const offset = vec2(side, cos(id.mul(125.45)))
    .mul(split)
    .mul(0.024);
  const echo = scene.sample(screenUV.add(offset).clamp(0.001, 0.999)).level(float(0)).rgb;
  const prism = scene.sample(screenUV.add(offset.mul(1.21)).clamp(0.001, 0.999)).level(float(0)).r;
  const seam = exp(slice.sub(0.5).mul(r.add(0.08)).mul(78));
  const shade = vec3(prism, echo.g, echo.b).mul(side.mul(0.65).add(1.23));
  const mixIn = smoothstep(0.07, 0.29, r)
    .mul(split)
    .mul(smoothstep(0.87, 1, r).oneMinus());
  const cuts = seam.mul(r.mul(-1.3).exp()).mul(mixIn);
  return mix(rgb, shade, mixIn.mul(0.9)).add(silk.mul(cuts).mul(3));
}

export function timeGrade(rgb: V3, scene: TextureNode, depth: TextureNode): V3 {
  const out = bossGrade(hushGrade(rgb, depth, bossClip), scene, depth);
  If(timeLens.z.greaterThan(0.001), () => {
    const world = getViewPosition(screenUV, depth.r, timeClip);
    const centre = vec3(timeLens.x, timeOrigin.z, timeLens.y);
    const p = world.sub(centre).div(KNELL.skill.radius);
    const eye = timeEye.xyz.sub(centre).div(KNELL.skill.radius);
    const r = p.xz.length();
    const pulse = exp(abs(timeEye.w).mul(-24));
    const ray = p.sub(eye).normalize();
    const along = dot(ray, eye).negate();
    const foot = eye.add(ray.mul(along));
    const d = foot.length();
    const silhouette = smoothstep(0.29, 0.88, fwidth(world).length());
    const ground = still(rgb, r, world.y.sub(timeOrigin.z), pulse, silhouette);
    out.assign(recoil(ground, scene, d, along, p.sub(eye).length()));
    If(d.lessThan(1.16).and(along.greaterThan(0)), () => {
      out.addAssign(vault(p, ray, foot, along, d, pulse));
    });
    If(timeLens.w.greaterThan(0.001).and(r.lessThan(1)), () => {
      out.assign(fracture(out, scene, p, r));
    });
  });
  return out;
}

// Accumulate only the active cast volumes in world space.
export const bossClip = uniform(new Matrix4());
export const silkAxis = uniform(new Vector4()),
  silkVeil = uniform(new Vector4());
export const sunAxis = uniform(new Vector4()),
  soulAxis = uniform(new Vector4());
export const sunVeil = uniform(new Vector4()),
  soulVeil = uniform(new Vector4());
export const abyssLens = uniform(new Vector4()),
  abyssPulse = uniform(new Vector4());
export const solarShake = new Vector3();

function castVeil(xz: Node<'vec2'>, axis: typeof silkAxis, field: typeof silkVeil) {
  const ab = axis.zw.sub(axis.xy);
  const ap = xz.sub(axis.xy);
  const u = dot(ap, ab).div(dot(ab, ab).max(0.001)).saturate();
  const local = ap.sub(ab.mul(u));
  const d = local.length().div(field.y.max(0.001));
  const cloud = sin(xz.x.mul(0.87).add(field.z)).mul(cos(xz.y.mul(0.63).sub(field.z)));
  const curl = cos(xz.x.mul(1.57).sub(xz.y.mul(1.29)).add(cloud));
  const edge = d.add(cloud.mul(0.044)).add(curl.mul(0.017));
  return smoothstep(0.43, 1, edge).oneMinus().mul(field.x);
}
function bossGrade(rgb: V3, scene: TextureNode, depth: TextureNode) {
  const out = rgb.toVar();
  If(sunVeil.x.max(soulVeil.x).max(silkVeil.x).greaterThan(0.0001), () => {
    const ground = getViewPosition(screenUV, depth.r, bossClip).xz.toVar();
    const sun = castVeil(ground, sunAxis, sunVeil).toVar();
    const soul = castVeil(ground, soulAxis, soulVeil).toVar();
    const blood = castVeil(ground, silkAxis, silkVeil).toVar();
    const heat = smoothstep(0.09, 0.63, rgb.r.sub(rgb.b.mul(0.73)));
    const ice = smoothstep(0.07, 0.58, rgb.b.sub(rgb.g.mul(0.48)));
    const weight = soul.div(sun.add(soul).max(0.0001));
    const colour = mix(vec3(0.17, 0.109, 0.155), vec3(0.26, 0.239, 0.44), weight);
    const dim = sun.max(soul).mul(mix(heat, ice, weight).oneMinus());
    const crimson = blood.mul(heat.oneMinus());
    const dye = mix(colour, vec3(0.48, 0.071, 0.127), blood.div(sun.add(soul).add(blood).max(0.0001)));
    const filter = mix(vec3(1), dye, dim.max(crimson)).toVar();
    out.mulAssign(filter);
    If(abyssPulse.x.greaterThan(0.0001), () => {
      const delta = screenUV.sub(abyssLens.xy);
      const d = delta.div(abyssLens.zw.max(0.0001)).length();
      const wave = exp(d.sub(abyssPulse.w).abs().mul(-7)).mul(abyssPulse.z);
      const bend = exp(d.mul(d).mul(-1.45)).mul(abyssPulse.y);
      const offset = delta
        .mul(bend.mul(0.32).sub(wave.mul(0.136)))
        .add(vec2(delta.y.negate(), delta.x).mul(bend.mul(0.135)));
      If(bend.add(wave).greaterThan(0.006), () => {
        const refracted = scene.sample(screenUV.add(offset).clamp(0.001, 0.999)).level(float(0)).rgb;
        const blue = scene.sample(screenUV.add(offset.mul(1.16)).clamp(0.001, 0.999)).level(float(0)).b;
        out.assign(
          mix(out, vec3(refracted.r, refracted.g, blue).mul(filter), smoothstep(0.006, 0.54, bend.add(wave))).add(
            vec3(0.12, 0.059, 0.34).mul(wave),
          ),
        );
      });
    });
  });
  return out;
}
