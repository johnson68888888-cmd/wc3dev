// The four helpers of the horde: smith, hauler, scout and warden. Their numbers, what they do when nobody is near, and
// their bodies with the gear in their hands. Used by horde.mjs and barracks.mjs.
import * as T from 'three';
import { geom } from '../../../experiments/godot-siege/baker.mjs';
import { DUTY } from '../../../games/bastion3d/src/data/duty.ts';
import { dressedModel as getModel } from './bind.mjs';
import { banner, clear, drape } from './clearance.mjs';
import { mend } from './mend.mjs';
import { inRow, poised } from './poise.mjs';
import { warden } from './rest.mjs';
import { skin } from './skins.mjs';
import { swing } from './swings.mjs';

const STEP = 0.05;
const YELLOW = [1, 0.62, 0.24];
/** What the web game's lab shows of each besides its common clips. `rounds` of a clip make a move; `pace` is the
 *  speed of a gait; `first` and `every`: seconds it has stood when it does so of itself, and between two. */
const CHORES = {
  H01: [{ name: '施工', clip: 'Work', rounds: 2 }],
  H02: [
    { name: '装卸', clip: 'Shift' },
    { name: '负重移动', clip: 'WalkLoaded', rounds: 3, stride: 0.92 },
  ],
  H03: [
    { name: '张望', clip: 'Watch', first: 0.6, every: 6 },
    { name: '潜行', clip: 'Walk', rounds: 3, stride: 1.02 },
  ],
  H04: [
    { name: '号令', clip: 'Order', first: 0.8, every: 11 },
    { name: '回防', clip: 'Recall' },
  ],
};
/** Sounds of a job: second of the clip, sound. */
const HEARD = { Work: [[0.72, 'atk-wood']] };
export const HELPERS = Object.keys(CHORES);
/** Seconds the hauler stands with its load between taking it up and setting it down. */
const HELD = 1;
const WALK = { H03: 'Run' };
const SWING = 40;
const even = (t) => Math.round(t / STEP) * STEP;
const round = (v) => +v.toFixed(4);
const poses = (seconds) => Math.max(20, Math.min(72, Math.ceil(seconds * 20)));

/** Its row in the table of moves. `long` tells the seconds of a clip in its file. */
export function kin(id, base, girth, long, heard, [attack, impact]) {
  const { blow, height } = DUTY[id];
  const at = (clip) => (clip === 'Shift' ? long(id, 'Load') + HELD + long(id, 'Unload') : long(id, clip));
  const swing = long(id, 'Attack');
  const struck = round((blow.at / swing) * base.rate);
  const chores = CHORES[id].map(({ name, clip, rounds, stride, first, every }, i) => {
    const cycle = round(rounds ? even(at(clip)) : at(clip));
    const beats = Array.from({ length: rounds ?? 1 }, (_, k) => k * cycle);
    return {
      ...{ name, look: 'chore', clip: i + 1, seconds: round(cycle * (rounds ?? 1)), cd: 0 },
      ...{ troops: false, pick: false, lift: [], beat: [], events: [], chore: true },
      ...(rounds && { cycle }),
      ...(stride && { pace: round(stride / cycle) }),
      ...(every && { first, every }),
      sound: beats.flatMap((t) => (HEARD[clip] ?? []).map(([s, sound]) => [round(t + s), heard(sound), false])),
    };
  });
  return {
    ...{ unit: `core:horde-${id}`, also: [], id, height, range: girth.reach, sight: girth.reach, hue: YELLOW },
    ...{ ranged: false, double: false },
    clips: ['Idle', WALK[id] ?? 'Walk', 'Attack', 'Attack', 'Death'].map((c) => round(long(id, c))),
    frames: [SWING, ...CHORES[id].map((c) => poses(at(c.clip)))],
    feet: [],
    moves: [
      {
        ...{ name: '攻击', look: 'chore', clip: 0, seconds: base.rate, cd: 0, troops: false, pick: false },
        ...{ lift: [], beat: [] },
        events: [{ time: struck, kind: 'strike', r: 0.9, amount: base.damage, single: true, fix: false, fire: false }],
        sound: [
          [round(Math.max(0, struck - 0.12)), heard(attack), false],
          [struck, heard(impact), true],
        ],
      },
      ...chores,
    ],
  };
}
export function unit(id, base, girth, name) {
  const look = DUTY[id];
  const own = `horde-${id}`;
  return {
    ...base,
    ...{ key: `core:${own}`, art: own, role: id, name, body: girth.body, evade: 0, range: girth.reach },
    ...{ stride: (look.run ?? look.walk).stride, yaw: -Math.PI / 2, scale: [1, 1], height: look.height },
    ...{ tall: look.height, gear: look.gear.map((_, k) => `${own}-weapon${k}`), warm: false, tone: 'moss' },
  };
}

const UP = new T.Vector3();
const AHEAD = new T.Vector3();
/** Hangs `gear` where the web bake held it: hafts run up its +Y and strike along +Z (legion/puppet.ts). */
function mount(gear, bone, p) {
  const seat = new T.Group();
  seat.position.fromArray(p.at);
  if (p.along) {
    UP.fromArray(p.along).normalize();
    AHEAD.fromArray(p.strike).addScaledVector(UP, -AHEAD.dot(UP)).normalize();
    seat.quaternion.setFromRotationMatrix(
      new T.Matrix4().makeBasis(new T.Vector3().crossVectors(UP, AHEAD), UP, AHEAD),
    );
  }
  seat.add(gear);
  bone.add(seat);
  return seat;
}
const clip = (m, name) => m.animations.find((c) => c.name === name);
/** The clip and second shown at `t` of a chore; `load`: how much of the burden is strapped on. */
function moment(m, name, t) {
  if (name !== 'Shift') return { name, t, load: name.endsWith('Loaded') ? 1 : 0 };
  const { up, down } = DUTY.H02.loaded;
  const taken = clip(m, 'Load').duration;
  const tied = (s) => Math.min(1, Math.max(0, s / 0.3));
  if (t < taken) return { name: 'Load', t, load: tied(t - up.at) };
  if (t < taken + HELD) return { name: 'IdleLoaded', t: t - taken, load: 1 };
  return { name: 'Unload', t: t - taken - HELD, load: 1 - tied(t - taken - HELD - down.at) };
}
/** Shows one moment of a clip on every model that has it. */
function show(mixers, now) {
  for (const [m, mixer] of mixers) {
    const own = clip(m, now.name);
    if (!own) continue;
    mixer.stopAllAction();
    const action = mixer.clipAction(own).setLoop(T.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.reset().play();
    action.time = Math.min(now.t, own.duration * 0.999999);
    mixer.update(0);
  }
}
/** Poses the body and whatever moves on bones of its own at every moment of its picture. */
function* stages(id, models, load, frames) {
  const mixers = models.map((m) => [m, new T.AnimationMixer(m.scene)]);
  const [body] = models;
  const seconds = (name) => clip(body, name).duration;
  const names = [WALK[id] ?? 'Walk', 'Attack', 'Death', 'Idle', 'Attack', ...CHORES[id].map((c) => c.clip)];
  let frame = 0;
  for (const [k, n] of [20, 20, 20, 20, ...frames].entries()) {
    const name = names[k];
    const long = name === 'Shift' ? seconds('Load') + HELD + seconds('Unload') : seconds(name);
    for (let i = 0; i < n; i++) {
      const now = moment(body, name, (long * i) / (n - 1));
      show(mixers, now);
      // Never quite nothing: a normal needs a surface.
      load?.scale.setScalar(now.load ? 0.4 + 0.6 * now.load : 0.001);
      body.scene.updateMatrixWorld(true);
      const restore = id === 'H04' && name === 'Death' && i > 10 ? warden(body, i) : null;
      yield frame++;
      restore?.();
    }
  }
}
// Move the front rim off the mane. The lashings lift with the shoulders, so measure the saddle
// in the crate's frame on each loaded pose. Its centre is recessed 20 mm above the four feet.
export function saddle(load, body) {
  const size = load.scale.y;
  // An empty frame also has a transform. Start and end the lift on the saddle
  // so the crate never grows through the hauler between two sampled poses.
  const span = Math.max(0.42, size);
  load.position.set(-0.172, 0, 0);
  load.rotation.z = -0.062;
  load.scale.x = 0.9 * size;
  const local = new T.Matrix4().makeRotationZ(-load.rotation.z);
  local.multiply(new T.Matrix4().makeTranslation(-load.position.x, 0, 0));
  local.multiply(load.parent.matrixWorld.clone().invert()).multiply(body.matrixWorld);
  const v = new T.Vector3();
  let top = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < body.geometry.attributes.position.count; i++) {
    body.getVertexPosition(i, v).applyMatrix4(local);
    if (Math.abs(v.x) < 0.377 * span && Math.abs(v.z) < 0.23 * span) top = Math.max(top, v.y);
  }
  if (!Number.isFinite(top)) throw Error('No saddle under load');
  load.translateY(top - 0.02 * size + 0.004);
  load.updateMatrixWorld(true);
}

export async function bake(k, dst) {
  const { id, frames } = k;
  const body = await getModel(`legion/${id}`);
  mend(body.parts[0]);
  const actor = body.scene.getObjectByName('actor');
  const props = actor?.userData.props ?? body.scene.userData.props;
  const gear = await Promise.all(DUTY[id].gear.map((g) => getModel(`legion/${g.id}`)));
  let load;
  for (const [i, g] of DUTY[id].gear.entries()) {
    const p = props.find((x) => x.id === g.id);
    const seat = mount(gear[i].scene, body.scene.getObjectByName(p.bone), p);
    if (g.load) load = seat;
  }
  const own = `horde-${id}`;
  body.owner = own;
  const all = 80 + frames.reduce((a, b) => a + b);
  const parts = [
    [own, `legion/${id}`, body],
    ...gear.map((g, i) => [`${own}-weapon${i}`, `legion/${DUTY[id].gear[i].id}`, g]),
  ];
  const names = ['Walk', 'Attack', 'Death', 'Idle', ...frames.map((_, k) => `Own${k}`)];
  const show = poised(body, inRow(names, [20, 20, 20, 20, ...frames]), (cb, bare) => {
    const paint = bare ? cb : clear(own, body, cb);
    for (const i of stages(id, [body, ...gear], load, frames)) paint(i);
  });
  for (const [key, url, m] of parts) {
    swing(body, key, m.parts[0], Uint32Array.from(m.parts[0].geometry.index.array), all, (cb) => {
      const paint = key === 'horde-H04-weapon1' ? (i) => banner(m, i, cb) : cb;
      const cloth = id === 'H04' && m === body ? drape(body, gear[1], paint) : paint;
      show((i) => {
        if (load && m !== body) saddle(load, body.parts[0]);
        cloth(i);
      });
    });
    if (geom[key].rows * all > 16384) throw Error(`Oversize actor atlas ${key}`);
    geom[key].loose = true;
    skin(url, key, dst);
  }
}
