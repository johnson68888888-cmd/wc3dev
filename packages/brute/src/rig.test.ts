// BruteRig: builds without a renderer, walking fires footsteps, acts crossfade and report their time, hiding, detail.
import { uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { BruteRig, bruteMats } from './index.ts';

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

test('roaring breathes from the jaw, forward and above the ground, and raises rage', () => {
  const puffs: THREE.Vector3[] = [];
  const U = { uTime: uniform(0), uRage: uniform(0) };
  const ev = { step: () => {}, breath: (p: THREE.Vector3) => puffs.push(p.clone()) };
  const rig = new BruteRig(ev, { mats: bruteMats(U), ...U });
  rig.update(0.05, 0);
  const calm = U.uRage.value;
  rig.play('roar');
  for (let i = 0; i < 10; i++) rig.update(0.05, 0);
  expect(puffs).toHaveLength(0);
  for (let i = 0; i < 30; i++) rig.update(0.05, 0);
  expect(puffs.length).toBeGreaterThan(20);
  expect(puffs.every((p) => p.y > 1 && p.z > 0)).toBe(true);
  expect(U.uRage.value).toBeGreaterThan(calm);
  rig.restart();
  expect(rig.actT).toBe(0);
});

test('hiding draws no part and turns the eye light off, keeping it in the scene (the light set stays the same)', () => {
  const rig = makeRig([]);
  const lights: THREE.Light[] = [];
  rig.root.traverse((o) => {
    if (o instanceof THREE.Light) lights.push(o);
  });
  rig.shown = false;
  rig.update(0.05, 0);
  let drawn = 0;
  rig.root.traverseVisible((o) => {
    if (o instanceof THREE.Mesh) drawn++;
  });
  expect(drawn).toBe(0);
  expect(lights.map((L) => [L.visible, L.intensity])).toEqual([[true, 0]]);
  rig.shown = true;
  rig.update(0.05, 0);
  expect(rig.shown).toBe(true);
  expect(lights[0]?.intensity).toBeGreaterThan(0);
});

test('detail scales the triangle count; the build after it is at full detail again', () => {
  const U = { uTime: uniform(0), uRage: uniform(0) };
  const ev = { step: () => {}, breath: () => {} };
  const tris = (rig: BruteRig): number => {
    let n = 0;
    rig.root.traverse((o) => {
      if (o instanceof THREE.Mesh) n += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    });
    return n;
  };
  const full = tris(new BruteRig(ev, { mats: bruteMats(U), ...U }));
  const half = tris(new BruteRig(ev, { mats: bruteMats(U), ...U, detail: 0.5 }));
  expect(half / full).toBeGreaterThan(0.2);
  expect(half / full).toBeLessThan(0.35);
  expect(tris(new BruteRig(ev, { mats: bruteMats(U), ...U }))).toBe(full);
});
