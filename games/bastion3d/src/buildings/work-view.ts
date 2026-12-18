// Moving subassemblies use the same instance batches, distance policy and shadow proxies as buildings.
import { Euler, Matrix4 } from 'three/webgpu';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import { WATER_LOOK } from '../data/terrain.ts';
import { GU } from '../render/uniforms.ts';
import type { Building } from './buildings.ts';
import type { BuildingView } from './site-props.ts';
import { type Berth, findBerth, gateTravel, millRunning } from './work-state.ts';

const berths = new Set<Berth>();
const pose = new Matrix4();
const angles = new Euler(0, 0, 0, 'YXZ');

export function detachWork(v: BuildingView): void {
  if (v.work) {
    if (v.work.berth) berths.delete(v.work.berth);
    v.batch.remove(v.work.slot);
    v.work = undefined;
  }
  v.checkedBerth = false;
}

export function updateWork(b: Building, v: BuildingView, dt: number): void {
  if (!BUILDING_ASSETS || !b.done) return;
  const key = b.def.key;
  if (key !== 'dock' && key !== 'saw' && key !== 'barracks') return;
  if (!v.work) mount(b, v);
  const w = v.work;
  if (!w) return;
  moveWork(b, v, dt, w);
}
function mount(b: Building, v: BuildingView) {
  const key = b.def.key;
  if (v.checkedBerth) return;
  const berth = key === 'dock' ? findBerth(b, berths) : undefined;
  if (key === 'dock' && !berth) {
    v.checkedBerth = true;
    return;
  }
  if (berth) berths.add(berth);
  const part = key === 'dock' ? 'skiff' : key === 'saw' ? 'blade' : 'portcullis';
  v.work = { slot: v.batch.add(part), amount: 0, berth };
}
function moveWork(b: Building, v: BuildingView, dt: number, w: NonNullable<BuildingView['work']>) {
  const key = b.def.key;
  if (w.berth) {
    const { x, z, yaw } = w.berth;
    const t = GU.uWaterT.value * 1.84 + x * 0.36 + z * 0.29;
    angles.set(0.046 * Math.sin(t), yaw + 0.019 * Math.cos(t * 0.58), 0.03 * Math.cos(t * 0.93));
    pose.makeRotationFromEuler(angles).setPosition(x, WATER_LOOK.y - 0.055 + 0.021 * Math.sin(t), z);
  } else if (key === 'saw') {
    if (millRunning(b)) w.amount = (w.amount + dt * 4.65) % (2 * Math.PI);
    pose.makeRotationZ(-w.amount).setPosition(b.x - 0.09, v.y + 0.415, b.z + 0.35);
  } else {
    w.amount = Math.max(gateTravel(b), w.amount - dt * 1.5);
    pose.makeTranslation(b.x, v.y + w.amount * 1.09, b.z);
  }
  v.batch.set(w.slot, pose);
}
