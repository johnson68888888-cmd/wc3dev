// The four helpers: the table against the installed files, and which clip each state of the simulation shows.
import { readFileSync } from 'node:fs';
import { beforeEach, expect, test } from 'vitest';
import { freshHorde } from '../ai/faction-state.ts';
import { horde } from '../ai/horde-state.ts';
import { placeBuilding } from '../buildings/buildings.ts';
import { DUTY } from '../data/duty.ts';
import { FACTION } from '../data/factions.ts';
import { RIG_JOINTS } from '../data/hero-glb.ts';
import { HELPERS, type Helper } from '../data/horde-industry.ts';
import { ZOMBIE, ZT } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { Z, ZSTATE, zSpawn } from '../zombies/zombies.ts';
import { type Memory, stance } from './duty-pose.ts';

interface Doc {
  nodes: { name: string; extras?: { props?: { id: string; bone: string }[] } }[];
  skins?: { joints: number[] }[];
  animations?: { name: string; samplers: { input: number }[] }[];
  accessors: { max: number[] }[];
}
const JOBS = Object.keys(HELPERS) as Helper[];
function doc(id: string): Doc {
  const b = readFileSync(new URL(`../assets/legion/${id}.glb`, import.meta.url));
  return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
}
const seconds = (d: Doc) =>
  new Map(d.animations?.map((a) => [a.name, Math.max(...a.samplers.map((s) => d.accessors[s.input].max[0]))]));
const clips = Object.fromEntries(JOBS.map((job) => [job, seconds(doc(job))])) as Record<Helper, Map<string, number>>;

test.each(JOBS)('%s has every clip and socket the table names, on a rig the shared pipelines take', (job) => {
  const look = DUTY[job];
  const d = doc(job);
  const { loaded } = look;
  const used = ['Idle', 'Attack', 'Death', look.walk.clip, look.run?.clip, look.gesture?.clip];
  used.push(loaded?.idle, loaded?.walk.clip, loaded?.up.clip, loaded?.down.clip);
  if (job === 'H01') used.push('Work');
  if (job === 'H04') used.push('Recall');
  for (const name of used) if (name) expect(clips[job].has(name), name).toBe(true);
  expect(clips[job].size).toBe(used.filter(Boolean).length);
  expect(d.skins?.[0].joints.length).toBeLessThanOrEqual(RIG_JOINTS);
  const props = d.nodes.find((n) => n.extras?.props)?.extras?.props ?? [];
  expect(props.map((p) => p.id)).toEqual(look.gear.map((g) => g.id));
  for (const p of props) expect(d.nodes.some((n) => n.name === p.bone)).toBe(true);
  for (const g of look.gear) if (g.cloth) expect([...seconds(doc(g.id)).keys()]).toEqual([...clips[job].keys()]);
});

test.each(JOBS)('%s lands its blow when the simulation deals the damage, and lies still before it sinks', (job) => {
  const { rate } = ZT[HELPERS[job].type];
  expect(clips[job].get('Attack')).toBeCloseTo(rate, 2);
  expect(DUTY[job].blow.at).toBeCloseTo(rate * ZOMBIE.hitAt, 2);
  expect(clips[job].get('Death')).toBeLessThan(DUTY[job].sink);
  expect(DUTY[job].sink).toBeLessThan(ZOMBIE.corpseT);
});

const memory = (job: Helper): Memory => ({ job, loaded: false, gait: 0, stood: 0.1, shifted: 99 });
const still = { went: 0, speed: 0, mt: 0 };
function hire(job: Helper): number {
  const i = zSpawn(HELPERS[job].type, 10, 10);
  Z.state[i] = ZSTATE.active;
  Z.mode[i] = ANIM.idle;
  return i;
}
beforeEach(() => {
  freshGame();
  G.factions[FACTION.horde].horde = freshHorde(false);
});

test('steps follow the ground covered, and the scout runs only at speed', () => {
  const i = hire('H03');
  Z.mode[i] = ANIM.move;
  const m = memory('H03');
  const slow = stance(i, m, clips.H03, { went: DUTY.H03.walk.stride / 4, speed: 1, mt: 0 });
  expect(slow).toEqual({ clip: 'Walk', phase: 0.25 });
  expect(stance(i, m, clips.H03, { went: 0, speed: 4.6, mt: 0 })).toEqual({ clip: 'Run', phase: 0.25 });
});

test('a smith hammers only while his own site stands unfinished beside him', () => {
  const i = hire('H01');
  const site = placeBuilding('spike', 11.5, 10, false, FACTION.horde);
  const industry = horde()?.industry;
  if (!industry) throw Error('no horde');
  expect(stance(i, memory('H01'), clips.H01, still).clip).toBe('Idle');
  industry.builder = site.id;
  expect(stance(i, memory('H01'), clips.H01, still)).toEqual({ clip: 'Work', phase: null, face: site });
  Z.x[i] = 40;
  expect(stance(i, memory('H01'), clips.H01, still).clip).toBe('Idle');
});

test('a hauler that stands takes its load up and sets it down; on the move it just changes gait', () => {
  const i = hire('H02');
  const m = { ...memory('H02'), loaded: true, stood: 2, shifted: 0.5 };
  expect(stance(i, m, clips.H02, still).clip).toBe('Load');
  expect(stance(i, { ...m, loaded: false }, clips.H02, still).clip).toBe('Unload');
  expect(stance(i, { ...m, shifted: 3 }, clips.H02, still).clip).toBe('IdleLoaded');
  Z.mode[i] = ANIM.move;
  expect(stance(i, m, clips.H02, still).clip).toBe('WalkLoaded');
  Z.mode[i] = ANIM.idle;
  expect(stance(i, m, clips.H02, still).clip).toBe('IdleLoaded');
});

test('a warden calls the horde to order at rest, and to the defence beside a struck building', () => {
  const i = hire('H04');
  const m = { ...memory('H04'), stood: 1.5 };
  expect(stance(i, m, clips.H04, still).clip).toBe('Order');
  placeBuilding('spike', 12, 10, true, FACTION.horde).hitT = G.time;
  expect(stance(i, m, clips.H04, still).clip).toBe('Recall');
  expect(stance(i, { ...m, stood: 6 }, clips.H04, still).clip).toBe('Idle');
});

test('death plays once to its end from any state', () => {
  for (const job of JOBS) {
    const i = hire(job);
    Z.state[i] = ZSTATE.dying;
    expect(stance(i, memory(job), clips[job], { ...still, mt: 9 })).toEqual({ clip: 'Death', phase: 1 });
  }
});
