// One carriage and one throwing arm per engine. Keep the wheels planted while the carriage traverses.
import { lerpAngle } from '@wc3dev/core';
import { Matrix4 } from 'three/webgpu';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import { catapultMount } from '../data/shots.ts';
import { G } from '../sim/game-state.ts';
import type { Building } from './buildings.ts';
import type { BuildingView } from './site-props.ts';

const hidden = new Matrix4().makeScale(0, 0, 0);
const turn = new Matrix4();
const swing = new Matrix4();
export const bedKey = (key: string): string =>
  BUILDING_ASSETS && (key === 'catapult' || key === 'catapult2') ? `${key}Bed` : key;
export function detachEngine(v: BuildingView): void {
  if (!v.engine) return;
  if (v.engine.load !== null) v.batch.remove(v.engine.load);
  v.batch.remove(v.engine.frame);
  v.batch.remove(v.engine.arm);
  v.engine = undefined;
}
export function placeEngine(v: BuildingView, b: Building, dt: number): void {
  if (b.def.key !== 'catapult' || !BUILDING_ASSETS || !b.done) return;
  v.engine ??= {
    load: b.lv > 1 ? v.batch.add(`${v.key}Load`) : null,
    frame: v.batch.add(`${v.key}Frame`),
    arm: v.batch.add(`${v.key}Arm`),
    yaw: 0,
  };
  const e = v.engine;
  const elapsed = G.time - b.shotT;
  const m = catapultMount(b.lv > 1);
  e.yaw = elapsed < 0.12 ? b.aimYaw : lerpAngle(e.yaw, b.aimYaw, 1 - Math.exp(-dt * 12));
  const draw = b.castAt === undefined ? 0 : Math.max(0, 1 - (b.castAt - G.time) / 0.24);
  const settle = Math.max(0, Math.min(1, (elapsed - 0.14) / 1.1));
  const angle =
    b.castAt !== undefined
      ? -0.16 + (m.angle + 0.16) * draw ** 2
      : m.angle * (1 - settle * settle * (3 - 2 * settle)) + 0.19 * Math.sin(elapsed * 21) * Math.exp(-elapsed * 7);
  turn.makeRotationY(e.yaw).premultiply(v.group.matrix);
  v.batch.set(e.frame, turn);
  swing.makeRotationX(angle).setPosition(0, m.y, m.z).premultiply(turn);
  v.batch.set(e.arm, swing);
  if (e.load !== null) v.batch.set(e.load, elapsed < 1.21 ? hidden : swing);
}
