// BruteRig: builds without a renderer, walking fires footsteps, acts crossfade and report their time.
import { uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { bruteMats, BruteRig } from './index.ts';

function makeRig(steps: THREE.Vector3[]): BruteRig {
  const U = { uTime: uniform(0), uRage: uniform(0) };
  return new BruteRig({ step: (p) => steps.push(p.clone()), breath: () => {} }, { mats: bruteMats(U), ...U });
}

test('walking 10 m fires a footstep per stride on the ground', () => {
  const steps: THREE.Vector3[] = [];
  const rig = makeRig(steps);
  rig.play('walk');
  for (let i = 0; i < 200; i++) rig.update(0.05, 0.05);
  expect(steps.length).toBeGreaterThanOrEqual(6);
  expect(steps.every((p) => p.y === 0)).toBe(true);
  expect(rig.walkW).toBe(1);
});

test('attack runs its clock; idle swaps back in', () => {
  const rig = makeRig([]);
  rig.play('attack');
  for (let i = 0; i < 20; i++) rig.update(0.05, 0);
  expect(rig.act).toBe('attack');
  expect(rig.actT).toBeCloseTo(1, 5);
  const hands = rig.hands(new THREE.Vector3());
  expect(Number.isFinite(hands.x + hands.y + hands.z)).toBe(true);
  rig.play('idle');
  expect(rig.act).toBe('idle');
});
