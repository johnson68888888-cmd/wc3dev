// Where the live portrait looks: each body's head at rest, and the web studio's own framing. Writes client/faces.json.
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { getModel } from '../../../experiments/godot-siege/baker.mjs';
import { HEADLESS, PORTRAITS } from '../../../games/bastion3d/src/data/portraits.ts';

const units = read('native/bastion/data/core/units.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
const { media } = JSON.parse(read('native/bastion/data/bake/actors.json'));
const urls = new Map(media.map((m) => [m.key, m.url]));
const lords = {
  K24: 'bone-emperor',
  M33: 'abyss-mother',
  N01: 'fallen-emperor',
  V12: 'pale-widow',
  R01: 'runaway-god',
  N02: 'fallen-emperor',
  V13: 'pale-widow',
  R21: 'blood-guard',
  R22: 'blood-warlock',
  R25: 'blood-headsman',
};
const names = {
  'ranger-unit': 'ranger',
  'walker-a': 'walker',
  'walker-b': 'coat',
  fatty: 'fat',
  'plague-king': 'king',
};
const framed = (key) => (Object.hasOwn(PORTRAITS, key) ? key : null);
function faceOf(u) {
  const model = u.model ?? u.art;
  const hire = units.find((o) => o.model === model && framed(o.role));
  const short = urls.get(model)?.split('/').pop() ?? '';
  return lords[model] ?? names[u.art] ?? framed(u.role) ?? (hire ? hire.role : framed(short));
}
const out = {};
for (const u of units) {
  const model = u.model ?? u.art;
  const key = faceOf(u);
  if (!key || out[model]) continue;
  const url = lords[model]
    ? `calamity/${model}`
    : model.startsWith('horde-')
      ? model.replace('horde-', 'legion/').replace('legion/father', 'models/horde-hero')
      : (urls.get(model) ?? (u.role === 'hammer-guard' ? `canyon/${u.role}` : `models/${model}`));
  const { scene, animations } = await getModel(url);
  const mixer = new T.AnimationMixer(scene);
  const idle = animations.find((c) => c.name === 'Idle');
  mixer.clipAction(idle).play();
  mixer.update(0);
  scene.updateMatrixWorld(true);
  const joints = HEADLESS[key] ? [HEADLESS[key]] : ['head', 'Head', 'tripoHead_0', 'body'];
  const head = joints.map((n) => scene.getObjectByName(n)).find(Boolean);
  if (!head) throw Error(`No head on ${url}`);
  const yaw = lords[model] ? -Math.PI / 2 : u.yaw;
  const p = head.getWorldPosition(new T.Vector3()).applyAxisAngle(new T.Vector3(0, 1, 0), yaw);
  const [span, drop, turn, pitch, light, rim] = PORTRAITS[key];
  p.y -= drop;
  const clip = u.lord?.clips.find((c) => c.key === 'Idle');
  out[model] = {
    at: p.toArray().map((v) => +v.toFixed(4)),
    yaw: +yaw.toFixed(5),
    frame: [span, turn, pitch, light],
    rim: `#${rim.toString(16).padStart(6, '0')}`,
    idle: clip ? [clip.start, clip.frames, clip.seconds] : [60, 20, +idle.duration.toFixed(3)],
  };
}
write('native/bastion/client/faces.json', `${JSON.stringify(out).replaceAll('},"', '},\n"')}\n`);
console.log(
  Object.keys(out).length,
  units.filter((u) => !out[u.model ?? u.art]).map((u) => u.art),
);
