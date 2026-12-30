// Sample the original bind matrices. Sockets use the same two rows and interpolation as the vertex shader.
import { AnimationMixer, DataUtils, LoopOnce, Vector3 } from 'three';
import { brushes } from './forms.mjs';

const sockets = {
  rider: { Grip1: null },
  rhino: { Head: [0.081, 0.407, 0.5] },
  panther: { Head: [0.069, 0.469, 0.5] },
  swallow: { Beak: [0.045, 0.37, 0.257] },
  ossuary: { Grip1: null, Crown: [0, 0.86, 0.09], Chest: [0, 0.716, 0.12] },
  vajra: { Grip1: null },
  dragon: { Skull: [0, 0.374, 0.391] },
  crane: { Beak: [0, 0.02, 0.325] },
  serpent: { Spine0: null, Spine38: null },
  fox: Object.fromEntries(brushes.map((length, i) => [`Silk${i}`, [0.0514, 0.3814, -0.5 - length]])),
  elephant: { Base: [0, 0.559, -0.073] },
  charger: { Base: [0, 0.429, -0.012] },
  kun: { Base: [0, 0.247, 0.033], Tips1: [0.489, 0.155, 0.013], 'Tips-1': [-0.488, 0.157, 0.129] },
  siegebow: { Lock: null },
};

function pins(part, key) {
  return Object.entries(sockets[key] ?? {}).map(([name, pivot]) => {
    const bone = part.skeleton.bones.find((b) => b.name === name);
    if (!bone) throw Error(`${key} lost ${name}`);
    const offset = pivot ? bone.worldToLocal(new Vector3(...pivot)) : new Vector3();
    return { name, bone, offset };
  });
}

function track(part, clip, ctx, steps) {
  const a = ctx.mixer.clipAction(clip);
  a.setLoop(LoopOnce, 1);
  a.clampWhenFinished = true;
  a.play();
  const base = ctx.palette.length / ctx.stride;
  for (let f = 0; f <= steps; f++) {
    a.time = (clip.duration * f) / steps;
    ctx.mixer.update(0);
    ctx.scene.updateMatrixWorld(true);
    part.skeleton.update();
    const y = ctx.floor ? settle(part, ctx.floor) : 0;
    const raw = part.skeleton.boneMatrices;
    for (let i = 0; i < raw.length; i += 16)
      for (let j = i; j < i + 3; j++) {
        ctx.palette.push(raw[j], raw[j + 4], raw[j + 8], raw[j + 12] + (j === i + 1 ? y : 0));
      }
    for (const { name, bone, offset } of ctx.pins) {
      const v = offset.clone().applyMatrix4(bone.matrixWorld);
      v.y += y;
      ctx.anchors[name].push(...v.toArray().map((n) => +n.toFixed(6)));
    }
  }
  a.stop();
  return { base, steps, seconds: +clip.duration.toFixed(5) };
}

// Solve the ground offset against the articulated soles, not the animated origin.
function settle(part, soles) {
  const v = new Vector3();
  let height = Number.POSITIVE_INFINITY;
  for (const i of soles) height = Math.min(height, part.getVertexPosition(i, v).y);
  return -0.001 - height;
}

export function sample(key, model, part) {
  if (!part.skeleton) return { palette: new Uint16Array(), clips: {}, anchors: {}, rows: 0, bones: 0 };
  const fixed = ['ossuary', 'vajra', 'tiger', 'panther', 'fox', 'charger', 'rhino', 'elephant'];
  const feet = part.geometry.attributes.position;
  const floor = fixed.includes(key)
    ? Array.from({ length: feet.count }, (_, i) => i).filter((i) => feet.getY(i) < 0.064)
    : null;
  const { scene, animations } = model;
  const bones = part.skeleton.bones.length;
  const ctx = {
    mixer: new AnimationMixer(scene),
    scene,
    stride: bones * 12,
    palette: [],
    anchors: {},
    pins: pins(part, key),
    floor,
  };
  for (const { name } of ctx.pins) ctx.anchors[name] = [];
  const clips = {};
  for (const clip of animations) {
    const steps = Math.max(40, Math.ceil(clip.duration * 40));
    clips[clip.name] = track(part, clip, ctx, steps);
  }
  if (!ctx.palette.every(Number.isFinite)) throw Error(`Invalid skin on ${key}`);
  const palette = Uint16Array.from(ctx.palette, DataUtils.toHalfFloat);
  return { palette, clips, anchors: ctx.anchors, rows: palette.length / ctx.stride, bones };
}
