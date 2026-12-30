// One view of every skeleton on two legs, whatever its joints are called. Some rigs hang all limbs side by side under
// one root: here each joint hangs from the one that carries it, so that a turn of the hips takes the whole body along.
import * as T from 'three';

/** Matches the joint `l` or any of the names `w` with the side before or after it. */
const side = (s, l, w) => {
  const low = s.toLowerCase();
  const all = w.flatMap((n) => [`${n}${s}`, `${s}${n}`, `${s}_${n}`, `${n}_${low}`]);
  return new RegExp(`^(mixamorig:?)?(${[l, ...all].join('|')})$`);
};
const limb = (s, long) => ({
  clav: side(s, `${long}Shoulder`, ['Clav', 'Clavicle']),
  arm: side(s, `${long}Arm`, ['Arm', 'Upper', 'UpperArm', 'Upperarm', 'upperarm']),
  fore: side(s, `${long}ForeArm`, ['Fore', 'Elbow', 'Forearm', 'forearm']),
  hand: side(s, `${long}Hand`, ['Hand', 'Wrist', 'hand']),
  thigh: side(s, `${long}UpLeg`, ['Thigh', 'thigh']),
  shin: side(s, `${long}Leg`, ['Shin', 'Calf', 'calf', 'shin', 'Knee']),
  foot: side(s, `${long}Foot`, ['Foot', 'foot']),
  toe: side(s, `${long}ToeBase`, ['Toe', 'ToeBase', 'ball']),
});
const NAMES = { L: limb('L', 'Left'), R: limb('R', 'Right') };
const TRUNK = {
  hips: /^(Hips|Hip|Pelvis|pelvis|Base)$/,
  head: /^(mixamorig:?)?(Head|head|RHead)$/,
  neck: /^(mixamorig:?)?(Neck|neck|neck_01|NeckTwist01)$/,
  chest: /^(Chest|chest|Spine02)$/,
};
/** Loose parts of the rigs that hang everything under one root, and what carries them. */
const LOOSE = [
  [/^(Tail|Lap|Skirt|Tabard|Apron|Train|S\d\d)/, 'hips'],
  [/^Cap([LR])$/, 'arm'],
  [/^(Cuff|Claw|Nail|Thumb|Pad)([LR])$/, 'hand'],
];

export function rig(list) {
  const find = (re) => list.find((b) => re.test(b.name));
  const legs = {};
  for (const s of ['L', 'R']) legs[s] = Object.fromEntries(Object.entries(NAMES[s]).map(([k, re]) => [k, find(re)]));
  const trunk = Object.fromEntries(Object.entries(TRUNK).map(([k, re]) => [k, find(re)]));
  const ready = ['L', 'R'].every((s) => legs[s].thigh && legs[s].shin && legs[s].foot) && trunk.hips;
  if (!ready) return null;
  const up = (b) => {
    const out = [];
    for (let p = b; p; p = p.parent) out.push(p);
    return out;
  };
  // The lowest joint that carries both legs and the head moves the body: some have a hip above the pelvis.
  const all = [legs.L.thigh, legs.R.thigh, trunk.head ?? trunk.chest].filter(Boolean).map(up);
  const shared = all[0].find((b) => all.every((row) => row.includes(b)));
  const flat = !list.includes(shared) || shared.name === 'Root';
  const hips = flat ? trunk.hips : shared;
  return { ...legs, ...trunk, hips, flat, carrier: carriers(list, legs, trunk, hips, flat) };
}

/** What carries the joints of a rig that hangs everything under one root: [joint, carrier]. */
function hung(list, legs, trunk, hips) {
  const waist = list.find((b) => b.name === 'Waist');
  const row = [hips, waist, trunk.chest, trunk.head].filter(Boolean);
  const out = row.slice(1).map((b, i) => [b, row[i]]);
  for (const { arm, fore, hand, thigh, shin, foot } of [legs.L, legs.R])
    out.push([arm, trunk.chest], [fore, arm], [hand, fore], [thigh, hips], [shin, thigh], [foot, shin]);
  return out.filter(([b, p]) => b && p);
}
/** The carrier of a loose part under the root. */
function holder(b, legs, trunk, hips) {
  if (b.name === 'Held') return legs.R.hand;
  const to = LOOSE.find(([re]) => re.test(b.name))?.[1];
  if (!to) return trunk.chest;
  return to === 'hips' ? hips : legs[/L$/.test(b.name) ? 'L' : 'R'][to];
}
/** Every joint and the one that carries it, carriers first. */
function carriers(list, legs, trunk, hips, flat) {
  const over = new Map(list.map((b) => [b, list.includes(b.parent) ? b.parent : null]));
  if (flat) {
    for (const [b, p] of hung(list, legs, trunk, hips)) over.set(b, p);
    for (const b of list) if (over.get(b)?.name === 'Root' && b !== hips) over.set(b, holder(b, legs, trunk, hips));
  }
  const out = new Map();
  const add = (b) => {
    if (!b || out.has(b)) return;
    add(over.get(b));
    out.set(b, over.get(b));
  };
  for (const b of list) add(b);
  return out;
}

/** Place and bearing of every joint of a pose that has been written. */
export const stance = (list) =>
  new Map(
    list.map((b) => [b, { p: b.getWorldPosition(new T.Vector3()), q: b.getWorldQuaternion(new T.Quaternion()) }]),
  );
/** A joint as its carrier sees it. */
export function seen(all, b, over) {
  const own = all.get(b);
  if (!over) return { p: own.p.clone(), q: own.q.clone() };
  const from = all.get(over);
  const back = from.q.clone().invert();
  return { p: own.p.clone().sub(from.p).applyQuaternion(back), q: back.multiply(own.q) };
}
/** Where a carrier takes a joint it sees like that. */
export function taken(from, rel) {
  if (!from) return { p: rel.p.clone(), q: rel.q.clone() };
  return { p: rel.p.clone().applyQuaternion(from.q).add(from.p), q: from.q.clone().multiply(rel.q) };
}
