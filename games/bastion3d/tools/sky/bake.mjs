// Gives the reduced machines their skeletons and motions, as portable glTF, and tells the rules when each blow lands.
// Usage (GLTF_TOOLS set): node tools/sky/bake.mjs <still folder> <rigged folder> [id...]   (see README.md)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bakeClip } from '../duty/clips.mjs';
import { writeActor } from '../duty/out.mjs';
import { Pose } from '../duty/pose.mjs';
import { machineAct } from './act.mjs';
import { BODIES } from './bodies.mjs';
import { plated, readMachine } from './frame.mjs';
import { arbiter } from './move-arbiter.mjs';
import { ascended } from './move-ascended.mjs';
import { drake } from './move-drake.mjs';
import { emperor } from './move-emperor.mjs';
import { falcon } from './move-falcon.mjs';
import { guard } from './move-guard.mjs';
import { healer } from './move-healer.mjs';
import { scorpion } from './move-scorpion.mjs';
import { titan } from './move-titan.mjs';
import { wolf } from './move-wolf.mjs';
import { tipsAt } from './tips.mjs';

const CLIPS = {
  J2: emperor,
  J3: ascended,
  U01: guard,
  U02: falcon,
  U03: wolf,
  U04: healer,
  U05: scorpion,
  U06: arbiter,
  U07: titan,
  U08: drake,
};
const [still, rigged, ...only] = process.argv.slice(2);
const TIMES = fileURLToPath(new URL('../../src/data/sky-clips.json', import.meta.url));

fs.mkdirSync(rigged, { recursive: true });
const times = {};
for (const [id, clips] of Object.entries(CLIPS)) {
  if (only.length && !only.includes(id)) continue;
  const def = BODIES[id];
  const body = plated(await readMachine(fs.readFileSync(path.join(still, `${id}.glb`))), def);
  const pose = new Pose(body);
  const actor = { act: machineAct(def, body), chains: [] };
  times[id] = {};
  const baked = clips.map((c) => {
    const { report, body: clip } = bakeClip(actor, body, pose, c);
    const { seconds, stride, hits } = report;
    const at = hits && tipsAt(id, c, body, pose, actor.act);
    times[id][c.name] = { seconds, ...(stride && { stride }), ...(hits && { hits, at }) };
    console.log(id, c.name, JSON.stringify({ miss: report.unreached, snap: report.snap, ground: report.ground }));
    return clip;
  });
  await writeActor(path.join(rigged, `${id}.glb`), body, baked);
}
// read late: several bakes may run side by side
const old = fs.existsSync(TIMES) ? JSON.parse(fs.readFileSync(TIMES, 'utf8')) : {};
const all = Object.entries({ ...old, ...times }).sort(([a], [b]) => a.localeCompare(b));
fs.writeFileSync(TIMES, `${JSON.stringify(Object.fromEntries(all), null, 2)}\n`);
