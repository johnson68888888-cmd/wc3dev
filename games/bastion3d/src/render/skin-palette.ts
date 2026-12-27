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
  If,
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
import { GU } from './uniforms.ts';

type F = T.Node<'float'>;
type V = T.Node<'vec3'>;
const clips = ['Walk', 'Attack', 'Die', 'Idle'];
const frames = 41;
function writeMatrix(data: Uint16Array, base: number, i: number, mat: T.Matrix4): void {
  for (let j = 0; j < 3; j++) {
    const to = 4 * (base + (i * 3 + j) * frames);
    for (let k = 0; k < 4; k++) data[to + k] = T.DataUtils.toHalfFloat(mat.elements[k * 4 + j]);
  }
}
function writeFrame(skin: T.Skeleton, data: Uint16Array, base: number, mat: T.Matrix4, bind?: T.Matrix4): void {
  for (let i = 0; i < skin.bones.length; i++) {
    mat.multiplyMatrices(skin.bones[i].matrixWorld, skin.boneInverses[i]);
    if (bind) mat.multiply(bind);
    writeMatrix(data, base, i, mat);
  }
}
function palette(data: Uint16Array, rows: number, poses: number): T.DataTexture {
  const tex = new T.DataTexture(data, frames, rows * poses, T.RGBAFormat, T.HalfFloatType);
  tex.userData.poses = poses;
  tex.minFilter = tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
export function bakeSkin(scene: T.Group, skin: T.Skeleton, animations: T.AnimationClip[]): T.DataTexture {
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
    for (let f = 0; f < frames; f++) {
      for (const t of tracks) t.dst.fromArray(t.values, f * t.size);
      scene.updateMatrixWorld(true);
      if (father) captureFather(skin, idx, f);
      writeFrame(skin, data, idx * rows * frames + f, mat);
    }
  }
  return palette(data, rows, names.length);
}

/** Sample an imported rig and its rigid hand prop on the same clock. This accepts uneven key times and tracks
 * outside the skeleton. The extra joint maps the prop's own vertices directly into the figure's space. */
export function bakeEquipped(
  root: T.Group,
  body: T.SkinnedMesh,
  prop: T.Mesh,
  animations: T.AnimationClip[],
): T.DataTexture {
  const skin = body.skeleton;
  const rows = (skin.bones.length + 1) * 3;
  const data = new Uint16Array(frames * rows * 4 * clips.length);
  const mat = new T.Matrix4();
  const mixer = new T.AnimationMixer(root);
  for (const [idx, name] of clips.entries()) {
    if (name === 'Die') continue; // field hires leave the scene at death
    const clip = T.AnimationClip.findByName(animations, name);
    if (!clip) throw Error(`Missing animation ${name}`);
    const action = mixer.clipAction(clip).play();
    action.paused = true;
    for (let f = 0; f < frames; f++) {
      action.time = (clip.duration * f) / (frames - 1);
      mixer.update(0);
      root.updateMatrixWorld(true);
      const base = idx * rows * frames + f;
      writeFrame(skin, data, base, mat, body.bindMatrix);
      writeMatrix(data, base, skin.bones.length, prop.matrixWorld);
    }
    action.stop();
  }
  mixer.uncacheRoot(root);
  root.updateMatrixWorld(true);
  return palette(data, rows, clips.length);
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
  // A steady pose needs just one palette in both the colour and shadow passes.
  // All vertices of a figure take the same branch, including a separate hand prop.
  const k = die.select(float(1), b.x.max(b.y).clamp(0, 1)).toVar();
  const live = b.y.greaterThan(b.x).select(float(ANIM.attack), float(ANIM.move));
  const mode = die.select(anim.y, k.equal(0).select(float(ANIM.idle), live)).toVar();
  const read = rowReader(tex, timing(vec4(anim.x, mode, anim.zw), false), mode);
  const pose = [read(0), read(1), read(2)];
  If(k.greaterThan(0).and(k.lessThan(1)), () => {
    const mode = float(ANIM.idle);
    const idle = rowReader(tex, timing(vec4(anim.x, mode, anim.zw), false), mode);
    for (let r = 0; r < 3; r++) pose[r].assign(mix(idle(r), pose[r], k));
  });
  return (r: number) => pose[r];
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
