// Bakes a cast of figures: each body's skeleton, skin and authored clips and the weapon in its hand, as portable glTF.
// Shared by the sunken court and the arcane court.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { bakeClip, round } from '../duty/clips.mjs';
import { readHaft } from '../duty/gear.mjs';
import { writeActor } from '../duty/out.mjs';
import { Pose } from '../duty/pose.mjs';
import { readBody, settle } from '../duty/rig.mjs';
import { placer } from './figure.mjs';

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

/** Turns a weapon about its haft (degrees), where it was delivered facing another way. */
function turn(tool, deg) {
  const c = Math.cos((deg * Math.PI) / 180);
  const s = Math.sin((deg * Math.PI) / 180);
  for (const list of [tool.position, tool.normal])
    for (let i = 0; i < list.length; i += 3) {
      const [x, z] = [list[i], list[i + 2]];
      list[i] = x * c + z * s;
      list[i + 2] = z * c - x * s;
    }
}

async function arm(actor, pose, report, { file, to }) {
  if (!actor.tool) return;
  const { id, length, grip } = actor.tool;
  const tool = await readHaft(file(id), length, grip);
  const { size = 1 } = actor;
  if (actor.tool.turn) turn(tool, actor.tool.turn);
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

async function bakeOne(actor, place) {
  const { file, to } = place;
  const body = settle(await readBody(file(actor.id)), actor.height);
  actor.build(body);
  const pose = new Pose(body);
  const report = { bones: body.bones.length, props: [], clips: {} };
  const grip = await arm(actor, pose, report, place);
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

/** `file(id)`: the delivered glb of a body or weapon; the results go to the folder `to`. */
export async function bakeCast(cast, place) {
  mkdirSync(place.to, { recursive: true });
  for (const actor of cast) await bakeOne(actor, place);
}
