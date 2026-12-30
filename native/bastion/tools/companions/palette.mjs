// Sample the original bind matrices. Sockets use the same two rows and interpolation as the vertex shader.
import { AnimationMixer, DataUtils, LoopOnce, Vector3 } from 'three';
import { brushes, shapes } from './forms.mjs';
import { gaits } from './stride.mjs';

const sockets = {
  rider: { Grip1: null },
  rhino: { Head: [0.081, 0.407, 0.5] },
  panther: { Head: [0.069, 0.469, 0.5] },
  swallow: { Beak: [0.045, 0.37, 0.257], Tips1: [0.5, 0.3099, 0.2424], 'Tips-1': [-0.5, 0.3342, 0.3131] },
  ossuary: {
    'Foot-1': [-0.159, 0, -0.004],
    Foot1: [0.159, 0, -0.02],
    Grip1: null,
    Crown: [0, 0.86, 0.09],
    Chest: [0, 0.716, 0.12],
  },
  vajra: { Grip1: null },
  dragon: { Skull: [0, 0.374, 0.391] },
  crane: { Beak: [0, 0.02, 0.325], Tips1: [0.5, 0.2191, -0.1035], 'Tips-1': [-0.5, 0.219, -0.1035] },
  serpent: { Spine0: null, Spine38: null },
  fox: Object.fromEntries(brushes.map((length, i) => [`Silk${i}`, [0.0514, 0.3814, -0.5 - length]])),
  elephant: { Base: [0, 0.521, -0.073] },
  charger: { Base: [0, 0.514, -0.041] },
  kun: { Base: [0, 0.247, 0.033], Tips1: [0.489, 0.155, 0.013], 'Tips-1': [-0.488, 0.157, 0.129] },
  siegebow: { Lock: [0, 0.287, -0.059] },
};

const pawName = (i) => `${i < 2 ? 'Haunch' : 'Shoulder'}${i % 2 ? 1 : -1}Paw`;

function pins(part, key) {
  const points = { ...sockets[key] };
  if (key in shapes) {
    const [, , , width, , , , z] = shapes[key];
    const [, , , soles] = gaits[key];
    for (const [i, toe] of z.entries()) {
      const side = i % 2 ? 1 : -1;
      points[pawName(i)] = [width * side, soles[i], toe];
    }
  }
  const pins = Object.entries(points).map(([name, pivot]) => {
    const bone = part.skeleton.bones.find((b) => b.name === name);
    if (!bone) throw Error(`${key} lost ${name}`);
    const offset = pivot ? bone.worldToLocal(new Vector3(...pivot)) : new Vector3();
    return { name, bone, offset };
  });
  if (key === 'ossuary')
    pins.push({ name: 'Edge', bone: pins.find((p) => p.name === 'Grip1').bone, offset: new Vector3(0, 0, 1) });
  if (key === 'charger' || key === 'elephant') {
    const { bone, offset } = pins[0];
    pins.push({ name: 'Back', bone, offset: offset.clone().add(new Vector3(0, 0, 1)) });
    pins.push({ name: 'Top', bone, offset: offset.clone().add(new Vector3(0, 1, 0)) });
  }
  return pins;
}

// The mixer does not rewrite an unchanged key. Restore the authored pose between adjustments.
function bindPose(part) {
  const bones = part.skeleton.bones;
  const positions = bones.map((b) => b.position.clone());
  const rotations = bones.map((b) => b.quaternion.clone());
  function copy(save) {
    for (const [i, bone] of bones.entries()) {
      if (save) {
        positions[i].copy(bone.position);
        rotations[i].copy(bone.quaternion);
      } else {
        bone.position.copy(positions[i]);
        bone.quaternion.copy(rotations[i]);
      }
    }
  }
  return copy;
}

function track(part, clip, ctx, steps) {
  const a = ctx.mixer.clipAction(clip);
  const save = ctx.adjust ? bindPose(part) : null;
  a.setLoop(LoopOnce, 1);
  a.clampWhenFinished = true;
  a.play();
  const base = ctx.palette.length / ctx.stride;
  for (let f = 0; f <= steps; f++) {
    a.time = (clip.duration * f) / steps;
    ctx.mixer.update(0);
    save?.(true);
    ctx.adjust?.(clip.name, f / steps);
    ctx.scene.updateMatrixWorld(true);
    part.skeleton.update();
    const y = support(part, ctx, clip.name);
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
    save?.(false);
  }
  a.stop();
  return { base, steps, seconds: +clip.duration.toFixed(5) };
}

function bottom(part, vertices) {
  const v = new Vector3();
  let height = Number.POSITIVE_INFINITY;
  for (const i of vertices) height = Math.min(height, part.getVertexPosition(i, v).y);
  return height;
}

// Sample once at bake time. An airborne gait can clear the ground. A fall can rest on any part of the skin.
function support(part, ctx, name) {
  if (ctx.anchors.Floor) {
    const gap = ctx.coil || name === 'Die' ? bottom(part, ctx.all) : 0;
    const offset = ctx.coil && name !== 'Attack' && name !== 'Seize' ? -0.0005 - gap : 0;
    ctx.anchors.Floor.push(0, +(gap + offset).toFixed(6), 0);
    return offset;
  }
  if (!ctx.floor) return 0;
  const low = bottom(part, name === 'Die' ? ctx.all : ctx.floor);
  return -0.001 - (ctx.paws && name === 'Walk' ? Math.min(0, low) : low);
}

// A low tail or hanging skirt must not lift all four feet off the ground.
function soles(part, feet) {
  const joints = part.geometry.attributes.skinIndex;
  const isFoot = part.skeleton.bones.map((bone) => bone.name.endsWith('Paw') || bone.name.startsWith('Foot'));
  const result = [];
  for (let i = 0; i < feet.count; i++) {
    if (feet.getY(i) < 0.064 && isFoot[joints.getX(i)]) result.push(i);
  }
  if (!result.length) throw Error('Grounded skin has no load-bearing vertices');
  return result;
}

// Reject visible seams after packing and keep each paw stationary through its own support interval.
function checkMotion(key, ctx, palette, clips) {
  for (const name of ['Idle', 'Walk']) {
    const clip = clips[name];
    if (!clip) continue;
    const row = clip.base + clip.steps;
    if (row >= 512) throw Error(`Motion blend row overflow on ${key}`);
    for (let j = 0; j < ctx.stride; j++) {
      const a = clip.base * ctx.stride + j;
      const z = row * ctx.stride + j;
      const jump = Math.abs(DataUtils.fromHalfFloat(palette[a]) - DataUtils.fromHalfFloat(palette[z]));
      if (jump > 0.0005) throw Error(`Open loop on ${key} ${name}, channel ${j}`);
    }
  }
  if (ctx.paws) checkStance(key, ctx.anchors, clips.Walk);
  if (key === 'serpent') checkSpine(ctx, clips);
}

// A second skin adjustment at pack time can reintroduce a full turn between adjacent keys.
function checkSpine({ palette, stride }, clips) {
  const rotation = [0, 1, 2, 4, 5, 6, 8, 9, 10];
  if (!clips.Seize) throw Error('Missing single-victim constriction');
  for (const [name, { base, steps }] of Object.entries(clips)) {
    const limit = ['Attack', 'Seize'].includes(name) ? 0.4 : 0.16;
    const trace = 1 + 2 * Math.cos(limit);
    const end = (base + steps + 1) * stride;
    for (let j = (base + 1) * stride; j < end; j += 12) {
      let dot = 0;
      for (const i of rotation) dot += palette[j + i] * palette[j + i - stride];
      if (dot < trace) throw Error(`Abrupt spine turn in ${name} at row ${Math.floor(j / stride) - base}`);
    }
  }
}

function checkStance(key, anchors, { base, steps }) {
  const [stance, height, phases] = gaits[key];
  for (const [i, phase] of phases.entries()) {
    const name = pawName(i);
    const paw = anchors[name];
    const z = [];
    let peak = 0;
    for (let f = 0; f <= steps; f++) {
      const u = (f / steps + phase) % 1;
      const at = (base + f) * 3;
      peak = Math.max(peak, paw[at + 1]);
      if (u >= stance) continue;
      if (Math.abs(paw[at + 1]) > 0.002) throw Error(`Unplanted ${key} ${name} at ${f}`);
      z.push(paw[at + 2] + shapes[key][6] * u);
    }
    if (peak < height * 0.85 || z.length < 2 || Math.max(...z) - Math.min(...z) > 0.0005) {
      throw Error(`Sliding or dragging paw on ${key} ${name}`);
    }
  }
}

export function sample(key, model, part, adjust) {
  if (!part.skeleton) return { palette: new Uint16Array(), clips: {}, anchors: {}, rows: 0, bones: 0 };
  const fixed = ['ossuary', 'vajra', 'tiger', 'panther', 'fox', 'charger', 'rhino', 'elephant'];
  const feet = part.geometry.attributes.position;
  const floor = fixed.includes(key) ? soles(part, feet) : null;
  const { scene, animations } = model;
  const bones = part.skeleton.bones.length;
  const ctx = {
    mixer: new AnimationMixer(scene),
    scene,
    adjust,
    stride: bones * 12,
    palette: [],
    anchors: {},
    pins: pins(part, key),
    floor,
    all: Array.from({ length: feet.count }, (_, i) => i),
    coil: key === 'serpent',
    paws: key in shapes,
  };
  if (ctx.coil || ['crane', 'swallow', 'kun'].includes(key)) ctx.anchors.Floor = [];
  for (const { name } of ctx.pins) ctx.anchors[name] = [];
  const clips = {};
  for (const clip of animations) {
    const precise = key === 'siegebow' || (key === 'ossuary' && clip.name === 'Attack');
    const steps = Math.max(precise ? 100 : 40, clip.tracks[0].times.length - 1, Math.ceil(clip.duration * 48));
    clips[clip.name] = track(part, clip, ctx, steps);
  }
  if (!ctx.palette.every(Number.isFinite)) throw Error(`Invalid skin on ${key}`);
  const palette = Uint16Array.from(ctx.palette, DataUtils.toHalfFloat);
  checkMotion(key, ctx, palette, clips);
  const fitted = { palette, clips, anchors: ctx.anchors, rows: palette.length / ctx.stride, bones };
  if (key === 'rider') {
    const i = part.skeleton.bones.findIndex((b) => b.name === 'Grip1');
    const hand = new Vector3().setFromMatrixPosition(part.skeleton.boneInverses[i].clone().invert());
    fitted.handle = [...hand.toArray(), i];
  }
  return fitted;
}
