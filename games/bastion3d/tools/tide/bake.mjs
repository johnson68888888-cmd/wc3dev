// Bakes the sunken court's fighters: a skeleton measured on each delivered body, its skin, authored clips and its own
// weapon, as portable glTF. Usage (GLTF_TOOLS set): node tools/tide/bake.mjs <handover folder> <output folder> [id...]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { bakeClip, round } from '../duty/clips.mjs';
import { readHaft } from '../duty/gear.mjs';
import { writeActor } from '../duty/out.mjs';
import { Pose } from '../duty/pose.mjs';
import { readBody, settle } from '../duty/rig.mjs';
import { CAST } from './cast.mjs';
import { placer } from './figure.mjs';

const [from, to, ...only] = process.argv.slice(2);
const { entries } = JSON.parse(readFileSync(path.join(from, '王庭交接清单.json'), 'utf8'));
const file = (id) => path.join(from, entries.find((e) => e.id === id).portable);
mkdirSync(to, { recursive: true });

/** Metres of an actor authored at one size and delivered at another. */
function enlarge(body, clips, size) {
  body.position = body.position.map((x) => x * size);
  for (const b of body.bones ?? []) b.head.multiplyScalar(size);
  for (const c of clips)
    for (const [i, a] of c.shifts)
      c.shifts.set(
        i,
        a.map((x) => x * size),
      );
}

async function arm(actor, pose, report) {
  if (!actor.tool) return;
  const { id, length, grip } = actor.tool;
  const tool = await readHaft(file(id), length, grip);
  const { size = 1 } = actor;
  await writeActor(path.join(to, `${id}.glb`), { ...tool, position: tool.position.map((x) => x * size) }, []);
  const hold = actor.grip(pose, tool);
  const { seat, along, strike } = hold.right;
  const place = { at: seat.toArray().map((x) => x * size), along: along.toArray(), strike: strike.toArray() };
  report.props.push({ id, bone: 'HandR', ...place, top: tool.top * size });
  hold.top = tool.top;
  return hold;
}
/** Where the weapon's head is when a clip lands its blow: ahead, up, right (m). */
function landing(pose, actor, clip, hold) {
  if (!hold || !clip.hits) return undefined;
  return clip.hits.map((t) => {
    actor.act(pose, clip.key(t), hold);
    const head = hold.right.seat.clone().addScaledVector(hold.right.along, hold.top);
    return head
      .applyQuaternion(pose.facing('HandR'))
      .add(pose.at('HandR'))
      .toArray()
      .map((x) => round(x * (actor.size ?? 1), 2));
  });
}

for (const actor of CAST) {
  if (only.length && !only.includes(actor.id)) continue;
  const body = settle(await readBody(file(actor.id)), actor.height);
  actor.build(body);
  const pose = new Pose(body);
  const report = { bones: body.bones.length, props: [], clips: {} };
  const grip = await arm(actor, pose, report);
  const played = { ...actor, chains: actor.chains?.(placer(body)) ?? [] };
  const clips = actor.clips.map((c) => {
    const { report: found, body: clip } = bakeClip(played, body, pose, c, grip);
    if (found.stride) found.stride = round(found.stride * (actor.size ?? 1));
    report.clips[c.name] = { ...found, tip: landing(pose, played, c, grip) };
    return clip;
  });
  if (actor.size) enlarge(body, clips, actor.size);
  await writeActor(path.join(to, `${actor.id}.glb`), body, clips, { props: report.props });
  writeFileSync(path.join(to, `${actor.id}.json`), `${JSON.stringify(report, null, 1)}\n`);
  console.log(actor.id, report.bones, 'bones', body.position.length / 3, 'vertices');
  for (const [name, r] of Object.entries(report.clips)) console.log(' ', name, JSON.stringify(r));
}
