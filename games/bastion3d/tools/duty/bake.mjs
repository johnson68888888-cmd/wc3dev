// Bakes the horde's duty actors: skin repair, clips, trailing cloth and equipment, as portable glTF.
// Usage (GLTF_TOOLS set, see ../characters/README.md): node tools/duty/bake.mjs <delivery folder> <output folder>
// [id...]
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { bakeClip, Tracks } from './clips.mjs';
import { drape } from './cloth.mjs';
import { flagBones, readFlag, readHaft, readPack } from './gear.mjs';
import { hauler } from './hauler.mjs';
import { writeActor } from './out.mjs';
import { Pose, vec } from './pose.mjs';
import { readBody, rebone, settle } from './rig.mjs';
import { scout } from './scout.mjs';
import { smith } from './smith.mjs';
import { warden } from './warden.mjs';

const [from, to, ...only] = process.argv.slice(2);
const ACTORS = [smith, hauler, scout, warden];
mkdirSync(to, { recursive: true });
const source = (id, name) => path.join(from, 'models', id, `${name}.glb`);
const save = (id, body, clips, extras) => writeActor(path.join(to, `${id}.glb`), body, clips, extras);
/** The banner's cloth, dragged along by the back that carries it. */
function bakeFlag(flag, actor, pose, clip, poseAt, how) {
  const seat = vec(actor.flag.seat);
  const tracks = new Tracks(clip, flag.pose);
  const ride = (t) => {
    poseAt(t);
    flag.pose.reset();
    flag.pose.q[0].copy(pose.facing(actor.flag.bone));
    flag.pose.shift[0].copy(pose.carry(actor.flag.bone, seat));
    flag.pose.solve();
  };
  const write = (f) => {
    // the runtime hangs the pole on the bone; only the cloth has a life of its own
    flag.pose.q[0].identity();
    tracks.write(f);
  };
  drape(flag.pose, flag.chains, { ...how, gust: 1.1, poseAt: ride, write });
  tracks.finish();
  return tracks.asClip(false);
}

async function equip(actor, pose, report) {
  const gear = {};
  if (actor.tool) {
    const { id, length, grip } = actor.tool;
    const tool = await readHaft(source(id, 'source'), length, grip);
    await save(id, tool, []);
    gear.grip = actor.grip(pose, tool);
    const { seat, along, strike } = gear.grip;
    report.props.push({ id, bone: 'HandR', at: seat.toArray(), along: along.toArray(), strike: strike.toArray() });
  }
  if (actor.pack) {
    const { id, height } = actor.pack;
    await save(id, await readPack(source(id, 'source'), height), []);
    report.props.push({ id, bone: 'Load', at: [0, 0, 0] });
  }
  if (actor.flag) {
    const { id, length, bone, seat } = actor.flag;
    const body = rebone(await readFlag(source(id, 'source'), length), flagBones(length));
    gear.flag = { body, pose: new Pose(body), chains: body.chains };
    report.props.push({ id, bone, at: vec(seat).sub(pose.rest(bone)).toArray() });
  }
  return gear;
}

for (const actor of ACTORS) {
  if (only.length && !only.includes(actor.id)) continue;
  const body = settle(await readBody(source(actor.id, 'walk')), actor.height, actor.ahead);
  // the static delivery has the same mesh and the full 2K maps
  body.maps = (await readBody(source(actor.id, 'source'))).maps;
  rebone(body, actor.bones(body.heads));
  actor.skin(body);
  const pose = new Pose(body);
  const report = { bones: body.bones.length, props: [], clips: {} };
  const { grip, flag } = await equip(actor, pose, report);
  const clips = actor.clips.map((c) => ({
    name: c.name,
    ...bakeClip(actor, body, pose, c, grip, flag && ((...how) => bakeFlag(flag, actor, pose, ...how))),
  }));
  for (const c of clips) report.clips[c.name] = c.report;
  await save(
    actor.id,
    body,
    clips.map((c) => c.body),
    { props: report.props },
  );
  if (flag)
    await save(
      actor.flag.id,
      flag.body,
      clips.map((c) => c.rider),
    );
  writeFileSync(path.join(to, `${actor.id}.json`), `${JSON.stringify(report, null, 1)}\n`);
  console.log(actor.id, report.bones, 'bones');
  for (const [name, r] of Object.entries(report.clips)) console.log(' ', name, JSON.stringify(r));
}
