// Flying Frost Wyrm (冰霜巨龙) view & flight: the Hunyuan GLB body (wyrm-glb.ts) with banked turns and wingbeats posed
// through uniforms, a spinning soul-core in the ribcage, the dual-layer cryo beam & wisps.
// Joins `scene` at module load (the body geometry fills in on load, before warmUp) so every shader compiles once.
import { lerp, lerpAngle, TAU } from '@wc3dev/core';
import * as THREE from 'three/webgpu';
import { SKILL } from '../data/skills.ts';
import { GATE_FX } from '../data/summon-fx.ts';
import { SOUL_LOOK } from '../data/summon-growth.ts';
import { blobPush } from '../fx/bars.ts';
import { R } from '../fx/particles.ts';
import { fxFrostWisps, fxIceShards } from '../heroes/lich-ice-fx.ts';
import { GATE } from '../heroes/summon-fx.ts';
import { soulStacks } from '../heroes/summon-souls.ts';
import { scene } from '../render/render.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { WYRM_BODY, WYRM_POSE, wyrmGeo, wyrmMat } from './wyrm-glb.ts';
import { buildBreath, coreMat } from './wyrm-mats.ts';

const CRUISE_H = 4.6;
const BREATH_DUR = 0.78;

function buildRig() {
  const root = new THREE.Group();
  root.visible = false;
  const body = new THREE.Mesh(wyrmGeo, wyrmMat());
  body.frustumCulled = false;
  const c = WYRM_BODY.core;
  const coreOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(c.r, 1), coreMat);
  coreOrb.position.set(...c.at);
  root.add(body, coreOrb);
  // heading first, then pitch and bank in the dragon's own frame
  root.rotation.order = 'YXZ';
  return { root, coreOrb, ...buildBreath() };
}
const rig = buildRig();
scene.add(rig.root, rig.breathOuter, rig.breathInner);

const lookTmp = new THREE.Vector3();
const mawTmp = new THREE.Vector3();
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
    bank + 0.6 * Math.sin(arrive * TAU),
  );
  const st = soulStacks();
  WYRM_POSE.glow.value = 1 + st * SOUL_LOOK.glow;
  const grown = 1 + st * SOUL_LOOK.size;
  rig.root.scale.setScalar(Math.max(0.01, (0.86 + 0.28 * depart) * (0.05 + 0.95 * arrive) * grown));
  rig.root.visible = out > 0;
  blobPush(x, gy, z, 2.2 * env);
  animateDragon(flapPh, w.breathT);
  updateBreath(w.tx, w.tz, w.breathT);
  mistAcc += dt * 12;
  for (; mistAcc >= 1; mistAcc--) {
    if (arrive === 1 && R() < 0.75) fxFrostWisps(x, y - 0.35, z, 1, 2.4);
  }
}

function animateDragon(ph: number, bt: number): void {
  WYRM_POSE.beat.value = Math.sin(ph);
  WYRM_POSE.lag.value = Math.sin(ph - 0.9);
  WYRM_POSE.tail.value = ph * 0.75;
  WYRM_POSE.open.value = bt < BREATH_DUR ? Math.sin((bt / BREATH_DUR) * Math.PI) : 0;
  rig.coreOrb.rotation.y = ph * 0.55;
  rig.coreOrb.rotation.x = ph * 0.35;
}

function updateBreath(tx: number, tz: number, bt: number): void {
  if (bt >= BREATH_DUR) {
    rig.breathOuter.visible = false;
    rig.breathInner.visible = false;
    rig.breathK.value = 0;
    return;
  }
  const f = bt / BREATH_DUR;
  rig.breathK.value = Math.sin(f * Math.PI) * 1.35;
  // the maw, dipped with the neck as wyrm-glb.ts bends it
  const [, my0, mz0] = WYRM_BODY.mouth;
  const dip = -0.3 * WYRM_POSE.open.value;
  const dz = mz0 - WYRM_BODY.neck;
  mawTmp.set(0, dz * Math.sin(dip) + my0 * Math.cos(dip), WYRM_BODY.neck + dz * Math.cos(dip) - my0 * Math.sin(dip));
  rig.root.updateMatrixWorld();
  rig.root.localToWorld(mawTmp);
  const mx = mawTmp.x;
  const my = mawTmp.y;
  const mz = mawTmp.z;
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
