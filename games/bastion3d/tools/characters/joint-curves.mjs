// Resample local GLB channels offline and replace only solved tracks.
import { Quaternion, Vector3 } from 'three/webgpu';

export function sample(c, t) {
  const s = c.getSampler();
  const times = s.getInput().getArray();
  const o = s.getOutput();
  let i = times.findIndex((x) => x >= t);
  if (i < 0) i = times.length - 1;
  const j = Math.max(0, i - 1);
  const u = i === j ? 0 : (t - times[j]) / (times[i] - times[j]);
  const a = o.getElement(j, []);
  const b = o.getElement(i, []);
  const node = c.getTargetNode();
  if (a.length === 4)
    node.setRotation(
      new Quaternion(...a)
        .normalize()
        .slerp(new Quaternion(...b).normalize(), u)
        .toArray(),
    );
  else if (c.getTargetPath() === 'translation')
    node.setTranslation(new Vector3(...a).lerp(new Vector3(...b), u).toArray());
}
export function write(doc, clip, times, tracks, compact = true) {
  const buf = doc.getRoot().listBuffers()[0];
  const input = doc.createAccessor().setType('SCALAR').setBuffer(buf).setArray(times);
  for (const [ch, values] of tracks) {
    const old = ch.getSampler();
    const size = ch.getTargetPath() === 'rotation' ? 4 : 3;
    const acc = doc
      .createAccessor()
      .setBuffer(buf)
      .setType(size === 4 ? 'VEC4' : 'VEC3');
    if (size === 4 && compact) acc.setArray(Int16Array.from(values, (v) => Math.round(32767 * v))).setNormalized(true);
    else acc.setArray(new Float32Array(values));
    const s = doc.createAnimationSampler().setInput(input).setOutput(acc);
    clip.addSampler(s);
    ch.setSampler(s);
    if (!clip.listChannels().some((c) => c.getSampler() === old)) {
      clip.removeSampler(old);
      old.dispose();
    }
  }
}
