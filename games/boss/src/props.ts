// Arena props: dead trees, rocks, a small graveyard, anti-horde stakes, scattered bones and skulls.
import { trophySkull } from '@wc3dev/brute';
import { noise3, rng, TAU } from '@wc3dev/core';
import { add, bakeStatic, blobGeo, lumpy, merge, tubeGeo, V3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import { groundH } from './ground.ts';
import { M } from './mats.ts';
import { scene } from './stage.ts';

type Rnd = () => number;

/** All props, baked into one mesh per material once built (they never move). */
const props = new THREE.Group();

/** Bare branching tree: each branch is a lumpy tube with 2-4 children down to depth 3. */
function treeGeo(seed: number): THREE.BufferGeometry {
  const r = rng(seed);
  const geos: THREE.BufferGeometry[] = [];
  const jit = (sx: number, sy: number, y0: number): THREE.Vector3 =>
    new V3((r() - 0.5) * sx, (r() + y0) * sy, (r() - 0.5) * sx);
  function branch(base: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, depth: number): void {
    const pts = [base.clone()];
    let p = base.clone();
    const d = dir.clone();
    for (let i = 1; i <= 4; i++) {
      d.add(jit(0.55, 0.2, -0.5)).normalize();
      p = p.clone().addScaledVector(d, len / 4);
      pts.push(p);
    }
    const o = { tub: 10 + 8 * (3 - depth), rad: depth === 0 ? 16 : 8, lump: 0.15, freq: 3, cap0: depth > 0 };
    geos.push(
      tubeGeo(
        pts.map((v) => [v.x, v.y, v.z] as const),
        (t) => rad * (1 - t * 0.75),
        o,
      ),
    );
    if (depth >= 3) return;
    const c = new THREE.CatmullRomCurve3(pts);
    const k = depth === 0 ? 4 : 2 + Math.floor(r() * 2);
    for (let i = 0; i < k; i++) {
      const t = 0.45 + r() * 0.5;
      const nd = d
        .clone()
        .add(jit(1.8, 0.6, 0))
        .normalize();
      branch(c.getPointAt(t), nd, len * (0.5 + r() * 0.2), rad * (1 - t * 0.75) * 0.7, depth + 1);
    }
  }
  branch(new V3(0, -0.4, 0), new V3(0, 1, 0), 5 + r() * 3, 0.38, 0);
  return merge(geos);
}

/** Point on a ring around the arena centre. */
function ringAt(a: number, d: number): [number, number] {
  return [Math.cos(a) * d, Math.sin(a) * d];
}

function treesAndRocks(r: Rnd): void {
  for (let i = 0; i < 11; i++) {
    const [x, z] = ringAt(r() * TAU, 15 + r() * 22);
    const m = add(props, treeGeo(100 + i), M.bark, [x, groundH(x, z), z], [0, r() * 6, (r() - 0.5) * 0.2]);
    m.scale.setScalar(0.8 + r() * 0.6);
  }
  for (let i = 0; i < 60; i++) {
    const [x, z] = ringAt(r() * TAU, 10.5 + r() * 40);
    const s = 0.3 + r() * r() * 2.2;
    const geo = blobGeo(lumpy(1, 0.6, 0.9, 0.35, 1.3, i), 32, 24);
    add(props, geo, M.rock, [x, groundH(x, z) - s * 0.2, z], [r(), r() * 6, r()], s, s > 0.6);
  }
}

/** Rounded-top headstone: a subdivided box squashed at the shoulders and roughened. */
function headstone(i: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(0.75, 1.2, 0.18, 10, 14, 3);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let k = 0; k < p.count; k++) {
    const vx = p.getX(k);
    const vy = p.getY(k);
    const vz = p.getZ(k);
    const top = vy > 0.3 ? 1 - (vx / 0.375) ** 2 * (vy - 0.3) * 0.9 : 1;
    const nx = vx * (1 + 0.03 * noise3(vx * 6, vy * 6, i));
    const nz = vz * (1 + 0.15 * noise3(vx * 5, vy * 5, i + 3));
    p.setXYZ(k, nx, Math.min(vy, 0.3 + 0.3 * top), nz);
  }
  g.computeVertexNormals();
  return g;
}

function graveyard(r: Rnd): void {
  for (let i = 0; i < 9; i++) {
    const a = 3.6 + i * 0.13 + (r() - 0.5) * 0.05;
    const [x, z] = ringAt(a, 12.5 + (i % 3) * 1.6);
    add(props, headstone(i), M.stone, [x, 0.45, z], [(r() - 0.5) * 0.3, -a + Math.PI / 2, (r() - 0.5) * 0.3]);
  }
}

function stakes(r: Rnd): void {
  for (let i = 0; i < 15; i++) {
    const [x, z] = ringAt(0.6 + i * 0.085, 13 + (r() - 0.5) * 0.4);
    const len = 2.6 + r() * 0.6;
    const radius = (t: number): number => (t > 0.82 ? (0.13 * (1 - t)) / 0.18 : 0.13) + 0.004;
    const spine = [[0, -0.4, 0] as const, [0, len * 0.5, 0] as const, [0, len, 0] as const];
    const o = { tub: 30, rad: 12, lump: 0.08, freq: 4, cap0: false, cap1: false };
    const m = add(props, tubeGeo(spine, radius, o), M.wood, [x, 0, z]);
    m.lookAt(x * 2, 1.5, z * 2);
    m.rotateX(Math.PI / 2 - 0.65);
  }
}

function bones(r: Rnd): void {
  const bone = tubeGeo(
    [
      [0, 0, 0],
      [0.25, 0.02, 0.05],
      [0.5, 0, 0],
    ],
    () => 0.035,
    { tub: 12, rad: 8, lump: 0.1 },
  );
  for (let i = 0; i < 14; i++) {
    const [x, z] = ringAt(r() * TAU, 3 + r() * 7);
    add(props, bone, M.bone, [x, 0.04, z], [0, r() * 6, 0]);
  }
  for (let i = 0; i < 4; i++) {
    const [x, z] = ringAt(r() * TAU, 4 + r() * 7);
    const s = trophySkull(M, props, [x, 0.12, z]);
    s.rotation.set(-0.3 + r() * 0.6, r() * 6, r() - 0.5);
    s.scale.setScalar(1.3);
  }
}

const r = rng(4242);
treesAndRocks(r);
graveyard(r);
stakes(r);
bones(r);
bakeStatic(props);
scene.add(props);
