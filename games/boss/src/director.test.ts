// Vitest: the demo director cycles its auto sequence, fires slam / roar cues once per act, and buttons take over.
import { bruteMats, BruteRig } from '@wc3dev/brute';
import { uniform } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { DUR, PATH_R, SEQ } from './data/demo.ts';
import { createDirector } from './director.ts';

function setup() {
  const U = { uTime: uniform(0), uRage: uniform(0) };
  const rig = new BruteRig({ step: () => {}, breath: () => {} }, { mats: bruteMats(U), ...U });
  const log: string[] = [];
  const hits: THREE.Vector3[] = [];
  const d = createDirector(rig, {
    impact: (p) => {
      log.push('impact');
      hits.push(p.clone());
    },
    roar: () => log.push('roar'),
  });
  const run = (s: number): void => {
    for (let t = 0; t < s; t += 0.05) d.step(0.05);
  };
  return { rig, d, log, hits, run };
}

describe('boss demo director', () => {
  it('runs the auto sequence in order, one cue per slam and roar', () => {
    const { d, log, hits } = setup();
    const acts: string[] = [];
    let prev = '';
    for (let t = 0; t < 60; t += 0.05) {
      d.step(0.05);
      if (d.ui.act.value === prev) continue;
      prev = d.ui.act.value;
      acts.push(prev);
    }
    const want = SEQ.map(([a]) => a as string);
    expect(acts.slice(0, want.length)).toEqual(want);
    expect(log.slice(0, 3)).toEqual(['impact', 'roar', 'impact']);
    expect(hits.every((p) => p.y === 0 && Math.hypot(p.x, p.z) < PATH_R + 4)).toBe(true);
  });

  it('walks the circle; idle stands still', () => {
    const { rig, d, run } = setup();
    run(2);
    expect(Math.hypot(rig.root.position.x, rig.root.position.z)).toBeCloseTo(PATH_R, 5);
    d.choose('idle');
    run(1);
    const p = rig.root.position.clone();
    run(1);
    expect(rig.root.position.distanceTo(p)).toBeLessThan(1e-6);
  });

  it('a button leaves auto mode; a one-shot returns to the act it interrupted', () => {
    const { rig, d, log, run } = setup();
    d.choose('idle');
    expect(d.ui.auto.value).toBe(false);
    d.choose('roar');
    run(DUR.roar + 0.2);
    expect(log).toEqual(['roar']);
    expect(rig.act).toBe('idle');
  });

  it('pressing the running slam again restarts it and its cue', () => {
    const { rig, d, log, run } = setup();
    d.choose('attack');
    run(1.5);
    d.choose('attack');
    expect(rig.actT).toBe(0);
    run(1.5);
    expect(log).toEqual(['impact', 'impact']);
  });

  it('toggling auto back on restarts the sequence', () => {
    const { d } = setup();
    d.choose('roar');
    d.toggleAuto();
    expect([d.ui.auto.value, d.ui.act.value]).toEqual([true, SEQ[0][0]]);
  });
});
