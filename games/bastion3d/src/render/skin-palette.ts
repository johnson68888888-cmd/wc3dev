// Bake once per appearance. A texel is one affine row and filtering interpolates adjacent poses.
import { TAU } from '@wc3dev/core';
import { perMaterial } from '@wc3dev/render';
import {
  attribute,
  cos,
  dot,
  Fn,
  float,
  fract,
  mix,
  normalLocal,
  positionGeometry,
  sin,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { SOL_FLINCH } from '../data/pose.ts';
import { CORPSE_SINK } from '../data/view.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { captureFather, FATHER_CLIPS } from './father-pose.ts';
import { capturePalms } from './silk-pose.ts';
import { GU } from './uniforms.ts';

type F = T.Node<'float'>;
type V = T.Node<'vec3'>;
const clips = ['Walk', 'Attack', 'Die', 'Idle'];
const frames = 41;
function writeFrame(skin: T.Skeleton, data: Uint16Array, base: number, mat: T.Matrix4): void {
  for (const [i, bone] of skin.bones.entries()) {
    const e = mat.multiplyMatrices(bone.matrixWorld, skin.boneInverses[i]).elements;
    for (let j = 0; j < 3; j++) {
      const to = 4 * (base + (i * 3 + j) * frames);
      for (let k = 0; k < 4; k++) data[to + k] = T.DataUtils.toHalfFloat(e[k * 4 + j]);
    }
  }
}
function captureJoints(skin: T.Skeleton, idx: number, f: number, father: boolean, palms: boolean): void {
  if (father) captureFather(skin, idx, f);
  if (palms) capturePalms(skin, f);
}
export function bakeSkin(
  scene: T.Group,
  skin: T.Skeleton,
  animations: T.AnimationClip[],
  spider = false,
): T.DataTexture {
  const rows = skin.bones.length * 3;
  const father = animations.some((clip) => clip.name === 'Knell');
  const names = father ? FATHER_CLIPS : clips;
  const data = new Uint16Array(frames * rows * 4 * names.length);
  const mat = new T.Matrix4();
  for (const [idx, name] of names.entries()) {
    const clip = T.AnimationClip.findByName(animations, name);
    if (!clip) throw Error(`Missing animation ${name}`);
    skin.pose();
    const tracks = clip.tracks.map((t) => {
      const [key, prop] = t.name.split('.');
      const bone = skin.getBoneByName(key);
      if (!bone || t.times.length !== frames) throw Error(`Invalid skin track ${t.name}`);
      const dst = prop === 'position' ? bone.position : bone.quaternion;
      return { dst, values: t.values, size: t.getValueSize() };
    });
    const palms = spider && name === 'Attack';
    for (let f = 0; f < frames; f++) {
      for (const t of tracks) t.dst.fromArray(t.values, f * t.size);
      scene.updateMatrixWorld(true);
      captureJoints(skin, idx, f, father, palms);
      writeFrame(skin, data, idx * rows * frames + f, mat);
    }
  }
  const tex = new T.DataTexture(data, frames, rows * names.length, T.RGBAFormat, T.HalfFloatType);
  tex.userData.poses = names.length;
  tex.minFilter = tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
/** The pose texture and strike duration a figure's material carries in `userData`. */
export interface SkinSource {
  tex: T.DataTexture;
  rate: number;
}
const skinOf = (m: T.Material) => m.userData as SkinSource;

function timing(anim: T.Node<'vec4'>, zombie: boolean) {
  const mode = anim.y;
  const run = fract(anim.x.div(TAU));
  const strike = zombie ? fract(anim.z.div(perMaterial(uniform(1), (m) => skinOf(m).rate)).add(anim.w)) : anim.z;
  const rest = fract(GU.uTime.mul(zombie ? anim.z : float(1 / 6)).add(anim.w));
  const live = mode
    .equal(ANIM.attack)
    .or(mode.greaterThan(ANIM.idle))
    .select(strike, mode.equal(ANIM.move).select(run, rest));
  const t = mode.equal(ANIM.die).select(anim.z.clamp(0, 1), live);
  return t
    .mul(frames - 1)
    .add(0.5)
    .div(frames)
    .toVar();
}
function rowReader(tex: T.TextureNode, x: F, mode: F) {
  const ids = attribute<'vec4'>('skinIndex', 'vec4');
  const w = attribute<'vec4'>('skinWeight', 'vec4');
  const h = perMaterial(uniform(1), (m) => 1 / skinOf(m).tex.image.height);
  const start = mode
    .mul(perMaterial(uniform(1), (m) => 1 / skinOf(m).tex.userData.poses))
    .add(h.mul(0.5))
    .toVar();
  return (r: number) => {
    const read = (i: F) => tex.sample(vec2(x, start.add(i.mul(3).add(r).mul(h)))).level(float(0));
    return read(ids.x).mul(w.x).add(read(ids.y).mul(w.y)).add(read(ids.z).mul(w.z)).add(read(ids.w).mul(w.w)).toVar();
  };
}
function effects(p: V, anim: T.Node<'vec4'>, zombie: boolean): V {
  const b = attribute<'vec4'>('aBlend', 'vec4');
  const hit = zombie ? b.x : fract(b.w).div(SOL_FLINCH.encode);
  const upper = smoothstep(0.74, 1.54, positionGeometry.y);
  const live = anim.y.equal(ANIM.die).select(float(0), float(1));
  const recoil = hit.mul(hit).mul(upper).mul(live);
  if (!zombie) return p.sub(vec3(0, recoil.mul(0.032), recoil.mul(0.15)));
  const t = GU.uTime.mul(11).add(anim.w.mul(18));
  const burn = b.z.max(0).mul(upper).mul(live);
  const stun = b.z.negate().max(0).mul(upper).mul(live);
  const arm = attribute<'float'>('aPart', 'float').greaterThan(1).select(float(1), float(0));
  const wave = sin(t.add(positionGeometry.x.mul(4)))
    .mul(arm)
    .mul(burn);
  return p.add(
    vec3(sin(t.mul(0.46)).mul(stun).mul(0.1), wave.mul(0.21).sub(stun.mul(0.09)), stun.mul(0.16).sub(recoil.mul(0.19))),
  );
}
// Soldiers retain the simulation's start/stop envelopes. Horde instances only read a single clip.
function rows(tex: T.TextureNode, anim: T.Node<'vec4'>, zombie: boolean) {
  if (zombie) return rowReader(tex, timing(anim, true), anim.y);
  const b = attribute<'vec4'>('aBlend', 'vec4');
  const die = anim.y.equal(ANIM.die);
  const mode = die.select(anim.y, b.y.greaterThan(b.x).select(float(ANIM.attack), float(ANIM.move)));
  const active = rowReader(tex, timing(vec4(anim.x, mode, anim.zw), false), mode);
  const idle = rowReader(tex, timing(vec4(anim.x, float(ANIM.idle), anim.zw), false), float(ANIM.idle));
  const k = die.select(float(1), b.x.max(b.y).clamp(0, 1));
  return (r: number) => mix(idle(r), active(r), k).toVar();
}
/** Skinned position of the figure in hand; materials sharing it carry their `SkinSource`. */
export function skinPosition(first: SkinSource, zombie: boolean): V {
  const tex = perMaterial(texture(first.tex), (m) => skinOf(m).tex);
  return Fn(() => {
    const anim = attribute<'vec4'>('aAnim', 'vec4');
    const xf = attribute<'vec4'>('aXf', 'vec4');
    const sc = attribute<'vec4'>('aTint', 'vec4').w;
    const read = rows(tex, anim, zombie);
    const a = read(0);
    const b = read(1);
    const c = read(2);
    const src = vec4(positionGeometry, 1);
    const point = vec3(dot(a, src), dot(b, src), dot(c, src)).toVar();
    const n = vec3(dot(a.xyz, normalLocal), dot(b.xyz, normalLocal), dot(c.xyz, normalLocal)).normalize().toVar();
    const co = cos(xf.w);
    const si = sin(xf.w);
    const yaw = (v: V) => vec3(co.mul(v.x).add(si.mul(v.z)), v.y, co.mul(v.z).sub(si.mul(v.x)));
    normalLocal.assign(yaw(n));
    const sink = anim.y.equal(ANIM.die).select(anim.z.sub(CORPSE_SINK.after).max(0).mul(CORPSE_SINK.crowd), float(0));
    return yaw(
      effects(point, anim, zombie)
        .sub(vec3(0, sink, 0))
        .toVar(),
    )
      .mul(sc)
      .add(xf.xyz);
  })();
}
