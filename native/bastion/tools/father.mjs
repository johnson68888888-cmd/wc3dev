// The grieving father as one more fighter of the horde's table: his laments, the order he sings them in, the poses of
// his seven clips and the points his magic hangs on. Used by horde.mjs and barracks.mjs.
import * as T from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { CANTICLE, FATHER, LAMENTS, poseBeat, TIME_BREAK, VERSES } from '../../../games/bastion3d/src/data/father.ts';

export const ID = 'father';
export const CLIPS = ['Walk', 'Attack', 'Die', 'Idle', 'Attack', 'Ribs', 'Harvest', 'Knell'];
/** Poses of his four laments, after the 80 every fighter has. */
export const FRAMES = [32, 48, 48, 72];
const LOOKS = ['weep', 'ribs', 'harvest', 'knell'];
const HZ = 30;
const round = (v) => +v.toFixed(4);
const curve = (m) => {
  const n = Math.round(m.seconds * HZ);
  return Array.from({ length: n + 1 }, (_, i) => round(poseBeat(m.key, i / n)));
};
/** What each lament does: whom it aims at takes it whole, everybody else in it a share. */
function events(m, damage) {
  const time = round(m.seconds * FATHER.contact);
  const blow = { time, kind: LOOKS[m.key], amount: round(damage * m.power) };
  if (m.key === CANTICLE.bolt) return [{ ...blow, r: 0.9, single: true }];
  const wide = { ...blow, r: m.radius, others: m.share };
  if (m.key === CANTICLE.ribs) return [{ ...wide, lane: true }];
  if (m.key === CANTICLE.harvest) return [{ ...wide, drain: FATHER.drain, most: FATHER.drainCap }];
  // Time stands still in the field for a breath before the bell.
  const still = { time: round(time - TIME_BREAK.lock), kind: 'still', r: m.radius, stop: TIME_BREAK.lock };
  return [still, wide];
}
const SOUNDS = [
  (t) => [
    [0.36, 'atk-blood', false],
    [t, 'cast-weep', true],
  ],
  (t) => [[t, 'cast-ribs', true]],
  (t) => [[t, 'cast-harvest', true]],
  (t) => [
    [0, 'cast-knell-rise', false],
    [t, 'cast-knell', true],
  ],
];
/** The native game's own fifth lament: the clock runs backwards over a field, and whoever stood in it when he began is
 * put back there. Its clip runs to the middle, waits, and runs back as well. */
const RETURN = { seconds: 3, wind: 0.5, hit: 2.05, radius: 4.4, power: 1.05, stop: 0.7, mend: 160 };
function rewind(damage, heard) {
  const n = Math.round(RETURN.seconds * HZ);
  const ease = (x) => Math.min(1, Math.max(0, x)) ** 2 * (3 - 2 * Math.min(1, Math.max(0, x)));
  const key = (t) => 0.5 * ease(t / 0.9) + 0.03 * Math.sin(Math.max(0, t - 0.9) * 5) * (t < RETURN.hit ? 1 : 0);
  const back = (t) => key(RETURN.hit - 0.12) * (1 - ease((t - RETURN.hit + 0.12) / 0.7));
  const pose = (t) => (t < RETURN.hit - 0.12 ? key(t) : back(t));
  const field = { fix: false, fire: false, single: false, r: RETURN.radius };
  return {
    ...{ name: '逆时', look: 'rewind', clip: 2, seconds: RETURN.seconds, cd: 0 },
    ...{ troops: true, pick: false, follows: true, lift: [], beat: [] },
    curve: Array.from({ length: n + 1 }, (_, i) => round(pose(i / HZ))),
    events: [
      { ...field, time: RETURN.wind, kind: 'wind' },
      {
        ...field,
        time: RETURN.hit,
        kind: 'rewind',
        amount: round(damage * RETURN.power),
        stop: RETURN.stop,
        most: RETURN.mend,
      },
    ],
    sound: [
      [RETURN.wind, heard('cast-knell-rise'), true],
      [RETURN.hit, heard('cast-harvest'), true],
    ],
  };
}
/** His row in the table of moves. `heard` numbers the sounds. */
export function kin(stats, clips, heard) {
  return {
    ...{ unit: `core:horde-${ID}`, also: [], id: ID },
    ...{ height: 6.4, range: stats.range, sight: FATHER.sight },
    ...{ hue: [1, 0.02, 0.045], ranged: true, double: false, clips, frames: FRAMES },
    feet: [],
    order: [...VERSES.map((v) => v.skill.key), CANTICLE.bolt, LAMENTS.length],
    moves: [
      ...LAMENTS.map((m) => ({
        ...{ name: m.name, look: LOOKS[m.key], clip: m.key, seconds: m.seconds, cd: 0 },
        ...{ troops: m.key > 0, pick: false, follows: true, lift: [], beat: [], curve: curve(m) },
        events: events(m, stats.dmg).map((e) => ({ fix: false, fire: false, single: false, ...e })),
        sound: SOUNDS[m.key](round(m.seconds * FATHER.contact)).map(([t, clip, there]) => [t, heard(clip), there]),
      })),
      rewind(stats.dmg, heard),
    ],
  };
}
export function unit(pattern, s) {
  const own = `horde-${ID}`;
  return {
    ...pattern,
    ...{ key: `core:${own}`, art: own, role: ID, name: FATHER.name },
    ...{ hp: s.hp, armor: s.armor, body: s.body, damage: s.dmg, bdmg: s.bdmg, speed: s.spd },
    ...{ range: s.range, rate: s.rate, stride: FATHER.stride, yaw: 0 },
    ...{ shield: `core:${s.armorType}`, attack: 'core:magic' },
    ...{ scale: [FATHER.scale, FATHER.scale], height: 2.1, tall: 6.4 },
    ...{ gear: [], icon: ['portraits-units', 5, 5, 18] },
    ...{ skill: 'core:none', tone: 'moss', warm: false },
  };
}
const HANDS = { HandR: 'RightHandIndex1', HandL: 'LeftHandIndex1', Chest: 'Chest', WingR: 'WingR', WingL: 'WingL' };
/** Hands, wings, head, and the ruby on his breast, which the web game weighs between the bones of the spine. */
export function points(scene) {
  scene.updateMatrixWorld(true);
  const [heart] = FATHER.ruby.bones.slice(1, 2);
  const at = scene.getObjectByName(heart[0]).worldToLocal(new T.Vector3(...FATHER.ruby.center));
  const own = Object.fromEntries(Object.entries({ ...HANDS, Head: 'Head' }).map(([k, bone]) => [k, [bone, 0, 0, 0]]));
  return { ...own, Ruby: [heart[0], ...at.toArray()] };
}

/** The fang he drives up out of the ground: ossuary() of the web's fx/ritual-forms.ts with its faces welded. */
function fang() {
  const g = new T.CylinderGeometry(1, 1, 1, 9, 17, true).translate(0, 0.5, 0);
  const a = g.getAttribute('position');
  for (let i = 0; i < a.count; i++) {
    const [x, h, z] = [a.getX(i), a.getY(i), a.getZ(i)];
    const flute = 0.69 + 0.14 * Math.cos(3 * Math.atan2(x, z)) + 0.32 * Math.cos(h * 27) * Math.exp(-4 * h);
    const r = (1 - h) ** 0.76 * flute;
    a.setXYZ(i, x * r + 2.1 * h * h * h - 0.37 * h, h, z * r * 0.94 + 0.36 * h * h);
  }
  return welded(g);
}
/** The rim of his clock: twelve arcs that meet at raised hour marks (the web's fx/clock-case.ts). */
function hours() {
  const pitch = (2 * Math.PI) / 12;
  const parts = Array.from({ length: 12 }, (_, i) => {
    const great = i % 3 === 0;
    const rim = new T.TorusGeometry(0.738, 0.034, 8, 10, pitch - 0.104).scale(1, 1, 1.76).rotateZ(i * pitch + 0.052);
    const mark = new T.OctahedronGeometry(1)
      .scale(...(great ? [0.187, 0.059, 0.105] : [0.116, 0.041, 0.072]))
      .translate(great ? 0.811 : 0.775, 0, 0)
      .rotateZ(i * pitch);
    return [rim.toNonIndexed(), mark];
  });
  return welded(mergeGeometries(parts.flat()));
}
function welded(g) {
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  const out = mergeVertices(g, 1e-3);
  out.computeVertexNormals();
  const n = out.getAttribute('position').count;
  return out.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2));
}
export function shapes(emit) {
  const made = { fang: fang(), hours: hours(), gem: welded(new T.OctahedronGeometry(1)) };
  for (const [name, shape] of Object.entries(made)) emit(`horde-${name}`, new T.Mesh(shape), null, 0);
}
