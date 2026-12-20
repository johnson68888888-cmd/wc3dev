// Flying Frost Wyrm (冰霜巨龙) view & flight: the Tripo GLB body (wyrm-glb.ts) with banked turns and wingbeats posed
// through a skinned flight cycle, a spinning soul-core in the ribcage, the dual-layer cryo beam & wisps.
// Joins `scene` at module load (the body geometry fills in on load, before warmUp) so every shader compiles once.
import { lerp, lerpAngle, TAU } from '@wc3dev/core';

import { SKILL } from '../data/skills.ts';
import { WYRM_FLIGHT as F, GATE_FX } from '../data/summon-fx.ts';
import { SOUL_LOOK } from '../data/summon-growth.ts';
import { blobPush } from '../fx/bars.ts';
import { R } from '../fx/particles.ts';
import { fxFrostWisps, fxIceShards } from '../heroes/lich-ice-fx.ts';
import { GATE } from '../heroes/summon-fx.ts';
import { soulStacks } from '../heroes/summon-souls.ts';
import { scene } from '../render/render.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { crownHeight } from '../trees/trees.ts';
import { groundY } from '../world/heights.ts';
import { flightFloor } from './wyrm-clearance.ts';
import { aimBreath, flapWyrm, flightLift, makeWyrmRig, strokeDuration } from './wyrm-motion.ts';

let altitude = 0;
const rig = makeWyrmRig();
rig.root.visible = false;
scene.add(rig.root, ...rig.beams);
let mistAcc = 0;
let hover = 0;
let beat = 0;
let bank = 0;
function advanceFlight(dt: number, travel: number, turn: number): number {
  const k = 1 - Math.exp(-dt * 5);
  hover += k * (1 - Math.min(1, (travel * SIM_HZ) / 6) - hover);
  bank += k * (Math.max(-F.roll, Math.min(F.roll, -turn * 2.8)) - bank);
  beat = (beat + (TAU * dt) / lerp(strokeDuration.fly, strokeDuration.hover, hover)) % TAU;
  return beat;
}

/** Updates the Frost Wyrm rig, wingbeats, soul-core & dual-layer Frost Breath every display frame. */
export function wyrmRender(dt: number, a: number): void {
  const w = G.hero.wyrm;
  if (w.left <= 0) {
    hover = bank = beat = 0;
    altitude = 0;
    rig.root.visible = false;
    for (const b of rig.beams) b.visible = false;
    return;
  }
  rig.root.visible = true;
  const x = lerp(w.px, w.x, a);
  const z = lerp(w.pz, w.z, a);
  const yaw = lerpAngle(w.pyaw, w.yaw, a);
  const turn = Math.atan2(Math.sin(w.yaw - w.pyaw), Math.cos(w.yaw - w.pyaw));
  const gy = groundY(x, z);
  const age = Math.max(0, w.full - w.left);
  const out = Math.min(1, Math.max(0, (age - GATE_FX.from) / (SKILL.frostwyrm.arrive - GATE_FX.from)));
  const arrive = out * out * (3 - 2 * out);
  const away = 1 - arrive;
  const depart = Math.min(1, w.left / 0.75);
  const env = arrive * depart;
  const flapPh = advanceFlight(dt, Math.hypot(w.x - w.px, w.z - w.pz), turn);
  const bob = flightLift(flapPh);
  const turned = Math.min(1, Math.max(0, age - SKILL.frostwyrm.arrive) / GATE_FX.turn);
  const facing = lerpAngle(Math.atan2(GATE.cx, GATE.cz), yaw, turned * turned * (3 - 2 * turned));
  const st = soulStacks();
  const grown = 1 + st * SOUL_LOOK.size;
  const floor = flightFloor(x, z, gy, facing, bank, grown, crownHeight);
  altitude = Math.max(floor, altitude - dt * F.descend);
  const y = lerp(altitude + (1 - depart) * 6.5 + bob, GATE.y, away);
  // arriving: flies out of the sky gate toward the camera, nose down, then turns the way the sim heads
  rig.root.position.set(lerp(x, GATE.x, away), y, lerp(z, GATE.z, away));
  const breath = w.breathT - (1 - a) / SIM_HZ;
  rig.root.rotation.set(
    0.046 * Math.sin(flapPh - 0.5) + 0.75 * Math.sin(arrive * Math.PI),
    facing,
    bank + 0.6 * Math.sin(arrive * TAU),
  );
  flapWyrm(rig, flapPh, breath, 1 + st * SOUL_LOOK.glow, hover);
  rig.root.scale.setScalar(Math.max(0.01, (0.86 + 0.28 * depart) * (0.05 + 0.95 * arrive) * grown));
  rig.root.visible = out > 0;
  blobPush(x, gy, z, 2.2 * env);
  updateBreath(w.tx, w.tz, breath, dt);
  mistAcc += dt * 12;
  for (; mistAcc >= 1; mistAcc--) {
    if (arrive === 1 && R() < 0.75) fxFrostWisps(x, y - 0.35, z, 1, 2.4);
  }
}

function updateBreath(tx: number, tz: number, bt: number, dt: number): void {
  const ty = groundY(tx, tz) + 0.45;
  if (!aimBreath(rig, tx, ty, tz, bt)) return;
  if (dt > 0 && R() < 0.65) fxIceShards(tx + (R() - 0.5) * 2.4, ty + 0.3, tz + (R() - 0.5) * 2.4, 2, 3.6, 2.2);
}
