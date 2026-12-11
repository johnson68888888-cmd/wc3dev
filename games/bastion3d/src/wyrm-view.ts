// Flying Frost Wyrm (冰霜巨龙 / Sindragosa) view & flight animation: drives the sculpted rig (wyrm-model.ts) with
// banked turns, majestic wingbeats, spinning draconic soul-core, articulated breath jaw, dual-layer cryo beam & wisps.
// Joins `scene` at module load so warmUp() compiles every shader once (0 late compiles).
import { lerp, lerpAngle } from '@wc3dev/core';
import * as THREE from 'three/webgpu';
import { blobPush } from './bars.ts';
import { SKILL } from './data/skills.ts';
import { GATE_FX } from './data/summon-fx.ts';
import { G } from './game-state.ts';
import { groundY } from './heights.ts';
import { fxFrostWisps, fxIceShards } from './lich-ice-fx.ts';
import { R } from './particles.ts';
import { scene } from './render.ts';
import { GATE } from './summon-fx.ts';
import { buildWyrmRig } from './wyrm-model.ts';

const TURN = Math.PI * 2;
const CRUISE_H = 4.6;
const BREATH_DUR = 0.78;

const rig = buildWyrmRig();
// heading first, then pitch and bank in the dragon's own frame
rig.root.rotation.order = 'YXZ';
scene.add(rig.root, rig.breathOuter, rig.breathInner);

const lookTmp = new THREE.Vector3();
let mistAcc = 0;

/** Updates the Frost Wyrm rig, wingbeats, soul-core & dual-layer Frost Breath every display frame. */
export function wyrmRender(dt: number, a: number): void {
  const w = G.hero.wyrm;
  if (w.left <= 0) {
    rig.root.visible = false;
    rig.breathOuter.visible = false;
    rig.breathInner.visible = false;
    rig.breathK.value = 0;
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
  const flapPh = G.time * 5.4;
  const bob = Math.sin(flapPh - 0.35) * 0.32;
  const y = lerp(gy + CRUISE_H + (1 - depart) * 6.5 + bob, GATE.y, away);
  // arriving: flies out of the sky gate toward the camera, nose down, then turns the way the sim heads
  rig.root.position.set(lerp(x, GATE.x, away), y, lerp(z, GATE.z, away));
  const turned = Math.min(1, Math.max(0, age - SKILL.frostwyrm.arrive) / GATE_FX.turn);
  const facing = lerpAngle(Math.atan2(GATE.cx, GATE.cz), yaw, turned * turned * (3 - 2 * turned));
  const bank = Math.max(-0.42, Math.min(0.42, -turn * 3.2));
  rig.root.rotation.set(
    0.09 * Math.sin(flapPh - 0.5) + 0.75 * Math.sin(arrive * Math.PI),
    facing,
    bank + 0.6 * Math.sin(arrive * TURN),
  );
  rig.root.scale.setScalar(Math.max(0.01, (0.86 + 0.28 * depart) * (0.05 + 0.95 * arrive)));
  rig.root.visible = out > 0;
  blobPush(x, gy, z, 2.2 * env);
  animateDragon(flapPh, w.breathT);
  updateBreath(x, y, z, yaw, w.tx, w.tz, w.breathT);
  mistAcc += dt * 12;
  for (; mistAcc >= 1; mistAcc--) {
    if (arrive === 1 && R() < 0.75) fxFrostWisps(x, y - 0.35, z, 1, 2.4);
  }
}

function animateDragon(ph: number, bt: number): void {
  const beat = Math.sin(ph);
  const lag = Math.sin(ph - 0.9);
  rig.wingL.inner.rotation.z = beat * 0.62 + 0.14;
  rig.wingR.inner.rotation.z = -beat * 0.62 - 0.14;
  rig.wingL.outer.rotation.z = lag * 0.56 - 0.18;
  rig.wingR.outer.rotation.z = -lag * 0.56 + 0.18;
  rig.wingL.outer.rotation.y = Math.cos(ph - 0.5) * 0.12;
  rig.wingR.outer.rotation.y = -Math.cos(ph - 0.5) * 0.12;
  const open = bt < BREATH_DUR ? Math.sin((bt / BREATH_DUR) * Math.PI) : 0;
  rig.neckBase.rotation.x = 0.06 + open * 0.24;
  rig.neckTop.rotation.x = 0.04 + open * 0.18;
  rig.jaw.rotation.x = 0.1 + open * 0.72;
  rig.coreOrb.rotation.y = ph * 0.55;
  rig.coreOrb.rotation.x = ph * 0.35;
  rig.coreRing.rotation.z = -ph * 0.9;
  for (let i = 0; i < rig.tailSegs.length; i++) {
    rig.tailSegs[i].rotation.y = Math.sin(ph * 0.75 - i * 0.65) * (0.14 + i * 0.025);
    rig.tailSegs[i].rotation.x = Math.cos(ph * 0.75 - i * 0.65) * 0.06;
  }
}

function updateBreath(x: number, y: number, z: number, yaw: number, tx: number, tz: number, bt: number): void {
  if (bt >= BREATH_DUR) {
    rig.breathOuter.visible = false;
    rig.breathInner.visible = false;
    rig.breathK.value = 0;
    return;
  }
  const f = bt / BREATH_DUR;
  rig.breathK.value = Math.sin(f * Math.PI) * 1.35;
  const mx = x + Math.sin(yaw) * 2.55;
  const my = y + 0.25;
  const mz = z + Math.cos(yaw) * 2.55;
  const ty = groundY(tx, tz) + 0.45;
  const len = Math.max(1, Math.hypot(tx - mx, tz - mz, ty - my));
  lookTmp.set(tx, ty, tz);
  for (const b of [rig.breathOuter, rig.breathInner]) {
    b.visible = true;
    b.position.set(mx, my, mz);
    b.lookAt(lookTmp);
    b.scale.set(1, 1, len);
  }
  if (R() < 0.65) fxIceShards(tx + (R() - 0.5) * 2.4, ty + 0.3, tz + (R() - 0.5) * 2.4, 2, 3.6, 2.2);
}
