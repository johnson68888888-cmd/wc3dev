// Build and track the separate rotating parts, including a dock upgraded after placement.
import { angDiff, lerpAngle } from '@wc3dev/core';
import { burst } from '@wc3dev/render';
import { Group } from 'three/webgpu';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import { BURSTS } from '../data/fx.ts';
import { BOLT_LIFT, COAST_GUN as gun } from '../data/shots.ts';
import { BUILDING_FX } from '../data/view.ts';
import { FX, fxSparks } from '../fx/particles.ts';
import { G } from '../sim/game-state.ts';
import { modelTop } from './building-models.ts';
import type { Building } from './buildings.ts';
import { launchX, launchZ, stoneHeight } from './catapult.ts';
import type { BuildingView } from './site-props.ts';

const T = BUILDING_FX.turret;
function mount(b: Building) {
  return b.def.key === 'dock' ? gun.deck : T.y + (b.lv > 1 ? BOLT_LIFT : 0);
}
export function installTurret(v: BuildingView): void {
  if (v.topSlot !== null) v.batch.remove(v.topSlot);
  v.top?.removeFromParent();
  v.top = null;
  v.topSlot = null;
  const coast = BUILDING_ASSETS && v.key === 'dock3';
  if (!coast && v.key !== 'ballista' && v.key !== 'ballista2') return;
  v.top = new Group();
  v.group.add(v.top);
  v.topSlot = v.batch.add(coast ? 'gun' : 'ballistaTop');
}
export function turretRest(b: Building, v: BuildingView): boolean {
  if (!v.top) return true;
  return (
    G.time - b.shotT >= 1 / T.recoilBack &&
    v.top.position.y === mount(b) &&
    Math.abs(angDiff(v.top.rotation.y, b.aimYaw)) < T.still
  );
}
export function aimTurret(b: Building, v: BuildingView, dt: number): void {
  const t = v.top;
  if (!t) return;
  const age = G.time - b.shotT;
  const kick = Math.max(0, 1 - age * T.recoilBack);
  const coast = b.def.key === 'dock';
  t.rotation.y = age < 0.12 ? b.aimYaw : lerpAngle(t.rotation.y, b.aimYaw, Math.min(1, dt * T.aim));
  if (!coast) {
    t.position.y = mount(b) - T.recoil * kick;
    return;
  }
  const back = gun.kick * kick * Math.min(1, age * 20);
  t.position.set(gun.x - back * Math.sin(t.rotation.y), gun.deck, gun.z - back * Math.cos(t.rotation.y));
  if (age < 0.12 && v.flashedAt !== b.shotT) {
    v.flashedAt = b.shotT;
    const x = launchX(b);
    const y = v.y + stoneHeight(b);
    const z = launchZ(b);
    fxSparks(x, y, z, 17, 5);
    burst(FX.dust, x, y, z, 7, BURSTS.dust, 1.9, 0.63, 0.56);
  }
}
export function turretHeight(b: Building, top: number): number {
  if (b.def.key === 'ballista') return Math.max(top, mount(b) + modelTop('ballistaTop'));
  if (BUILDING_ASSETS && b.st.model === 'dock3') return Math.max(top, mount(b) + modelTop('gun'));
  return top;
}
