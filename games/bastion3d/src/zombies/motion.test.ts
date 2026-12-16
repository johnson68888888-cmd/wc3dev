// Validate the motion table against every crowd row and the exact damage phase used in zombie-step.
import { DataUtils } from 'three/webgpu';
import { expect, test } from 'vitest';
import { type Stance, Z_TRACK_ID, Z_TRACKS } from '../data/motion/tracks.ts';
import { ZOMBIE } from '../data/zombies.ts';
import { ZGEO } from './crowd-models.ts';
import { hordeAtlas, motionKeys, sampleMotion } from './zombie-attack-pose.ts';

test('every appearance has its own track and both matriarchs share one', () => {
  expect(Z_TRACK_ID.map((row) => row.length)).toEqual(ZGEO.map((row) => row.length));
  expect(Z_TRACK_ID[0][2]).toBe(Z_TRACK_ID[2][1]);
  expect([...new Set(Z_TRACK_ID.flat())].sort((a, b) => a - b)).toEqual(Z_TRACKS.map((_, i) => i));
  for (const kind of ['idle', 'attack'] as const) {
    const signatures = new Set(Z_TRACKS.map((r) => JSON.stringify(r[kind])));
    expect(signatures.size).toBe(Z_TRACKS.length);
  }
});

test.each(Z_TRACKS.map((r, i) => [i, r] as const))('appearance %i loops without jumps or overshoot', (i, r) => {
  expect(r.seconds).toBeGreaterThan(0);
  expect(r.attack.some(([t]) => t === ZOMBIE.hitAt)).toBe(true);
  for (const beats of [r.idle, r.attack]) {
    const keys = motionKeys(r.rest, beats);
    for (let j = 1; j < keys.length; j++) expect(keys[j][0]).toBeGreaterThan(keys[j - 1][0]);
    const start = Object.values(sampleMotion(keys, 0));
    const end = Object.values(sampleMotion(keys, 1));
    for (const [k, v] of start.entries()) expect(v).toBeCloseTo(end[k], 10);
    for (const [t, pose] of beats) {
      const value = sampleMotion(keys, t);
      for (const name of Object.keys(pose) as (keyof Stance)[]) expect(value[name]).toBeCloseTo(pose[name] ?? 0, 6);
    }
    checkCurve(keys, i);
  }
});
function checkCurve(keys: ReturnType<typeof motionKeys>, i: number): void {
  for (let j = 0; j < 120; j++) {
    const u = j / 120;
    const index = keys.findIndex(([t]) => t > u);
    const a = keys[index - 1][1];
    const b = keys[index][1];
    const p = sampleMotion(keys, u);
    for (const k of Object.keys(p) as (keyof Stance)[]) {
      const v = p[k] ?? 0;
      if (!Number.isFinite(v) || v < Math.min(a[k] ?? 0, b[k] ?? 0) - 1e-6 || v > Math.max(a[k] ?? 0, b[k] ?? 0) + 1e-6)
        throw Error(`track ${i} ${k} overshoot at ${u}`);
    }
  }
}

test('the packed half float attack rows land on the damage key', () => {
  const { width, height, data } = hordeAtlas.image;
  if (!data) throw Error('Missing motion data');
  const rows = height / Z_TRACKS.length;
  const x = width * ZOMBIE.hitAt;
  expect(x).toBe(Math.round(x));
  for (const [i, r] of Z_TRACKS.entries()) {
    const p = sampleMotion(motionKeys(r.rest, r.attack), ZOMBIE.hitAt);
    const base = ((i + 0.5) * rows * width + x) * 4;
    expect(DataUtils.fromHalfFloat(data[base])).toBeCloseTo(p.armL ?? 0, 2);
    expect(DataUtils.fromHalfFloat(data[base + width * 4])).toBeCloseTo(p.armR ?? 0, 2);
  }
});
