// Three independent forge channels per hero. Surface light uses skinned positions and the current head bone.
// All motes share existing batches and sample the mounted weapon, never the simulation's facing estimate.
import { emit } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { PREFS } from '../app/prefs.ts';
import { UPGRADE } from '../data/forge.ts';
import type { GlbHeroKey } from '../data/hero-glb.ts';
import { FX } from '../fx/particles.ts';
import { G } from '../sim/game-state.ts';
import { forgeSurface } from './hero-mat.ts';

const palette = { watcher: 0xffba45, iron: 0xff681c, blademaster: 0xff2029, lichking: 0x50caff };
type Channel = ReturnType<typeof forgeSurface>;
const arm = new THREE.Vector3();
const step = (v: number, t: number, dt: number): number =>
  v + Math.sign(t - v) * Math.min(Math.abs(t - v), dt > 0 ? dt / 0.4 : 1);
function channel(
  root: THREE.Object3D,
  mats: THREE.MeshStandardMaterial[],
  color: THREE.Color,
  weapon: boolean,
): Channel[] {
  const list: Channel[] = [];
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const i = mats.indexOf(mesh.material as THREE.MeshStandardMaterial);
    if (i < 0) return;
    const s = forgeSurface(mesh, color, weapon);
    mats[i] = s.m;
    list.push(s);
  });
  return list;
}

function power(lv: number): number {
  if (!PREFS.gearGlow) return 0;
  const [, low, mid, high] = UPGRADE.tiers;
  if (lv >= high) return 1;
  if (lv >= mid) return 0.68;
  return lv >= low ? 0.26 : 0;
}
const bodyPower = (lv: number) => (lv >= UPGRADE.tiers[2] ? power(lv) : 0);
type Tick = (dt: number, flare: number) => void;
export function forgeLook(
  key: GlbHeroKey,
  root: THREE.Object3D,
  body: THREE.MeshStandardMaterial[],
  weapon?: THREE.MeshStandardMaterial[],
): Tick {
  if (key === 'ghoul' || !weapon) return () => {};
  const k = key === 'hero' ? 'watcher' : key;
  const color = new THREE.Color(palette[k]);
  const bone = root.getObjectByName('head') ?? root;
  const grip = root.getObjectByName('sword-edge') ?? root.getObjectByName('forge-edge') ?? root;
  const suit = channel(root, body, color, false);
  const blade = channel(root, weapon, color, true);
  const head = new THREE.Vector3();
  const pool = k === 'lichking' ? FX.souls : k === 'blademaster' ? FX.wisps : FX.embers;
  let w = 0;
  let b = 0;
  let h = 0;
  let beat = 0;
  return (dt, flare) => {
    const levels = G.hero.upgrades[k];

    w = step(w, power(levels[0]), dt);
    b = step(b, bodyPower(Math.max(levels[3], levels[4])), dt);
    h = step(h, bodyPower(levels[2]), dt);
    bone.getWorldPosition(head);
    for (const s of blade) s.light.set(w * (0.72 + flare), 0, w > 0.26 ? w * 2 : 0);
    for (const s of suit) {
      s.head.copy(head);
      s.head.y += 0.1;
      s.light.set(0, b * b * 0.28, h * 0.52);
    }
    if (dt <= 0 || !(w || b || h)) return;
    beat += dt;
    if (beat < 0.047) return;
    beat %= 0.047;
    motes(root, head, grip, pool, w, b, h, flare);
  };
}

function motes(
  root: THREE.Object3D,
  head: THREE.Vector3,
  grip: THREE.Object3D,
  pool: typeof FX.souls,
  w: number,
  b: number,
  h: number,
  flare: number,
): void {
  const { x, y, z } = root.position;
  const a = G.time * 3.8;
  if (h > 0.92) halo(head, pool, a);
  if (b > 0.4) {
    const r = b > 0.86 ? 0.52 : 0.33;
    emit(pool, x + r * Math.cos(a), y + (b > 0.86 ? 0.06 : 1.05), z + r * Math.sin(a), 0, 0.65, 0, 0.47, 0.085);
  }
  if (w > 0.92 || (w > 0.4 && flare > 0)) {
    grip.updateWorldMatrix(true, false);
    for (let j = 0; j < 3; j++) {
      const t = a + j * 2.094;
      arm.set(Math.cos(t) * 0.085, 0.3 + 0.23 * j, Math.sin(t) * 0.085).applyMatrix4(grip.matrixWorld);
      emit(pool, arm.x, arm.y, arm.z, 0, 0.18, 0, 0.14 + flare * 0.08, 0.095 + flare * 0.14);
    }
  }
}

function halo(head: THREE.Vector3, pool: typeof FX.souls, a: number): void {
  for (let j = 0; j < 28; j++) {
    const theta = a + (j * Math.PI) / 14;
    emit(
      pool,
      head.x + Math.cos(theta) * 0.27,
      head.y + (pool === FX.souls ? 0.68 : 0.59) + Math.sin(theta) * 0.037,
      head.z + Math.sin(theta) * 0.27,
      0,
      0.06,
      0,
      0.085,
      pool === FX.embers ? 0.044 : 0.09,
    );
  }
}
