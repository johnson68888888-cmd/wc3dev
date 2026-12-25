// Bakes the corrupted prelate and the brood mother: the raw art cut down, on the crowd body's skeleton and captured
// clips, with trailing cloth and new attacks, as portable glTF.
// The .json beside each body holds its named points for src/legion/sockets.json (pack.mjs writes them there).
// Usage (GLTF_TOOLS set): node tools/elders/bake.mjs <folder with 17B, 18C and E8 .glb> <output folder> [id...]
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Vector3 } from 'three';
import { bakeClip } from '../duty/clips.mjs';
import { writeActor } from '../duty/out.mjs';
import { Pose } from '../duty/pose.mjs';
import { broodmother } from './broodmother.mjs';
import { donor } from './donor.mjs';
import { replay } from './mocap.mjs';
import { prelate } from './prelate.mjs';
import { reduce } from './reduce.mjs';
import { borrow, fit } from './skin.mjs';
import { sockets } from './sockets.mjs';
import { holdOf, readStaff } from './staff.mjs';

const [art, to, ...only] = process.argv.slice(2);
const RAW = { C01: '17B', C02: '18C', W04: 'E8' };
const raw = (id) => path.join(art, `${RAW[id]}.glb`);
mkdirSync(to, { recursive: true });

function assemble(body, from, actor) {
  fit(body, from);
  if (actor.drop) {
    const faces = Array.from({ length: body.index.length / 3 }, (_, i) => body.index.slice(i * 3, i * 3 + 3));
    body.index = Uint32Array.from(faces.filter((f) => !actor.drop(body.position, f)).flatMap((f) => [...f]));
  }
  console.log(actor.id, 'mean gap to the donor', borrow(body, from).toFixed(4), 'm');
  body.bones = from.bones.map(({ name, parent, head }) => ({ name, parent, head }));
  body.at = new Map(body.bones.map((b, i) => [b.name, i]));
  for (const [name, parent, head] of [
    ...['R', 'L'].map((s) => {
      const [a, b] = [`Fore${s}`, `Hand${s}`].map((n) => body.bones[body.at.get(n)].head);
      return [`Twist${s}`, `Fore${s}`, a.clone().lerp(b, 0.5).toArray()];
    }),
    ...actor.bones,
  ]) {
    body.at.set(name, body.bones.length);
    body.bones.push({ name, parent: body.at.get(parent), head: new Vector3(...head) });
  }
  actor.skin(body);
}
/** A clip that plays what was captured, with the actor's own limbs `over` it. */
function captured(clip, from) {
  const take = from.clip(clip.from);
  return { ...clip, seconds: take.seconds, key: (t) => ({ take, t, over: clip.over?.(t / take.seconds) }) };
}

for (const actor of [prelate, broodmother]) {
  if (only.length && !only.includes(actor.id)) continue;
  const [body, from] = await Promise.all([reduce(raw(actor.id), actor.triangles), donor(actor.donor)]);
  assemble(body, from, actor);
  const pose = new Pose(body);
  const extras = {};
  let hold;
  if (actor.tool) {
    hold = holdOf(from);
    const { id, triangles } = actor.tool;
    await writeActor(path.join(to, `${id}.glb`), await readStaff(raw(id), triangles, hold), []);
    extras.equipment = { grip: 'HandR', offset: hold.seat.toArray(), scale: 1 };
    console.log(id, 'length', hold.length.toFixed(2), 'held at', hold.share.toFixed(2));
  }
  const player = {
    ...actor,
    act(p, key, grip) {
      if (!key.take) return actor.act(p, key, grip);
      replay(p, from.bones, key.take, key.t);
      if (key.over) actor.limbs(p, key.over);
      return 0;
    },
  };
  const clips = actor.clips.map((c) => {
    const clip = c.from ? captured(c, from) : c;
    const baked = bakeClip(player, body, pose, clip, hold);
    console.log(' ', c.name, JSON.stringify(baked.report));
    return { ...baked.body, name: c.name };
  });
  let top = 0;
  for (const v of body.index) top = Math.max(top, body.position[v * 3 + 1]);
  await writeActor(path.join(to, `${actor.id}.glb`), body, clips, { ...extras, rigHeight: +top.toFixed(4) });
  const own = Object.entries(actor.tips).map(([k, at]) => [k, Array.isArray(at) ? at : [at, pose.rest(at).toArray()]]);
  const held = Object.entries(actor.staff ?? {}).map(([k, share]) => {
    const p = pose.rest('HandR').clone().add(hold.seat);
    return [k, ['HandR', p.addScaledVector(hold.along, (share - hold.share) * hold.length).toArray()]];
  });
  const tips = Object.fromEntries([...own, ...held]);
  const marks = { ...actor.marks, ...(actor.staff && { Gem: tips.Focus, Top: tips.Edge }) };
  const spots = sockets(pose, clips, tips, marks, actor.height / top);
  writeFileSync(path.join(to, `${actor.id}.json`), JSON.stringify(spots));
  for (const hit of [0.47, 0.45, 0.56])
    for (const n of ['Focus', 'Second'])
      if (n in tips)
        console.log(
          ' ',
          n,
          'at',
          hit,
          spots[2][n].slice(hit * 600, hit * 600 + 3),
          spots[3][n].slice(hit * 600, hit * 600 + 3),
        );
  console.log('  step', spots.step, 'feet', JSON.stringify(spots.feet));
  console.log(actor.id, body.index.length / 3, 'triangles', body.bones.length, 'bones', top.toFixed(3), 'm');
}
