// Author rest-space masks and pivot tracks once. The same glTF skin supplies close views and crowd palettes.
import { Euler, Quaternion, Vector3 } from 'three';

export const TAU = Math.PI * 2;
export function smooth(a, b, x) {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
}
export function crest(a, b, c, t) {
  return smooth(a, b, t) * (1 - smooth(b, c, t));
}
const vec = (p) => new Vector3(...p);
const xyz = (x, y, z) => new Quaternion().setFromEuler(new Euler(x, y, z, 'YXZ')).toArray();
const base = [0, 0, 0];

export class Rig {
  constructor(doc, p, key) {
    this.doc = doc;
    this.key = key;
    this.p = p;
    this.bones = new Map();
    this.clips = new Map();
    this.root = doc.getRoot();
    this.scene = this.root.listScenes()[0];
    this.joint('Base', '', base);
  }
  joint(name, parent, at) {
    const node = this.doc.createNode(name);
    const offset = parent
      ? vec(at)
          .sub(vec(this.bones.get(parent).at))
          .toArray()
      : at;
    node.setTranslation(offset);
    const entry = { at, node, offset, parent, id: this.bones.size };
    this.bones.set(name, entry);
    (parent ? this.bones.get(parent).node : this.scene).addChild(node);
  }
  accessor(type, arr) {
    return this.doc.createAccessor().setType(type).setArray(arr).setBuffer(this.root.listBuffers()[0]);
  }
  bind(mask) {
    const position = this.p.getAttribute('POSITION');
    const n = position.getCount();
    const bones = new Uint16Array(n * 4);
    const weights = new Float32Array(n * 4);
    const v = [];
    for (let i = 0; i < n; i++) {
      const entries = Object.entries(mask(...position.getElement(i, v), i))
        .filter(([, w]) => w > 0)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4);
      const sum = entries.reduce((s, [, w]) => s + w, 0);
      if (!sum) throw Error(`No influence ${i} ${v}`);
      for (let j = 0; j < entries.length; j++) {
        const [name, w] = entries[j];
        bones[4 * i + j] = this.bones.get(name).id;
        weights[4 * i + j] = w / sum;
      }
    }
    this.p.setAttribute('JOINTS_0', this.accessor('VEC4', bones));
    this.p.setAttribute('WEIGHTS_0', this.accessor('VEC4', weights));
    const skin = this.doc.createSkin(this.key).setSkeleton(this.bones.get('Base').node);
    const bind = [];
    for (const {
      node,
      at: [x, y, z],
    } of this.bones.values()) {
      skin.addJoint(node);
      bind.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1);
    }
    skin.setInverseBindMatrices(this.accessor('MAT4', new Float32Array(bind)));
    this.root
      .listNodes()
      .find((n) => n.getMesh())
      .setSkin(skin);
  }
  clip(name, seconds, pose, steps = 40) {
    const clip = this.doc.createAnimation(name);
    const time = this.accessor(
      'SCALAR',
      Float32Array.from({ length: steps + 1 }, (_, i) => (seconds * i) / steps),
    );
    // A pose lists angles, or a quaternion with a shift where a limb was solved.
    const angles = ([x, y, z, ...move]) => ({ q: xyz(x, y, z), move, turned: x || y || z });
    const solved = ({ q, at }) => ({ q: q.toArray(), move: at, turned: true });
    const frames = Array.from({ length: steps + 1 }, (_, i) => pose(i / steps));
    for (const [key, { node, offset }] of this.bones) {
      const samples = frames.map((f) => f[key] ?? base).map((v) => (Array.isArray(v) ? angles(v) : solved(v)));
      const channel = (path, values, type) => {
        const output = this.accessor(type, new Float32Array(values.flat()));
        const s = this.doc.createAnimationSampler().setInput(time).setOutput(output).setInterpolation('LINEAR');
        clip
          .addSampler(s)
          .addChannel(this.doc.createAnimationChannel().setSampler(s).setTargetNode(node).setTargetPath(path));
      };
      if (samples.some((v) => v.turned))
        channel(
          'rotation',
          samples.map((v) => v.q),
          'VEC4',
        );
      if (samples.some((v) => v.move.some(Boolean)))
        channel(
          'translation',
          samples.map(({ move }) => offset.map((v, i) => v + (move[i] ?? 0))),
          'VEC3',
        );
    }
  }
}

// Blend across segment centres, with a short flexion zone around each joint.
export function chain(names, stops, x, width) {
  const out = {};
  let remain = 1;
  for (let i = 0; i < stops.length; i++) {
    const n = remain * smooth(stops[i] - width, stops[i] + width, x);
    out[names[i]] = remain - n;
    remain = n;
  }
  out[names.at(-1)] = remain;
  return out;
}
