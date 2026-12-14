// Boss view: plays the animation the sim chose, footstep / breath effects, death fall, boss health bar.
import { BruteRig } from '@wc3dev/brute';
import { hypot, lerp, lerpAngle } from '@wc3dev/core';
import { jet } from '@wc3dev/render';
import type * as THREE from 'three/webgpu';
import { slamAt, thumpAt } from '../audio/sound-at.ts';
import { BOSS_FX, BREATH } from '../data/fx.ts';
import { BOSS_DETAIL } from '../data/view.ts';
import { BOSS_DEF } from '../data/zombies.ts';
import { fxShock } from '../fx/fx.ts';
import { FX, fxDust, R } from '../fx/particles.ts';
import { bossHp } from '../hud/state.ts';
import { camShake } from '../render/camera.ts';
import { inView } from '../render/in-view.ts';
import { M } from '../render/materials.ts';
import { scene } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { zHiddenByFog } from '../world/vision.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { bossIndex } from './boss.ts';
import { BOSS } from './boss-state.ts';

export const boss = new BruteRig(
  {
    step(p: THREE.Vector3): void {
      fxDust(p.x, p.z, STEP.dust, STEP.spd, STEP.size);
      thumpAt(p.x, p.z, STEP.thump);
      if (inView(p.x, p.z, STEP.seen)) camShake(STEP.shake);
    },
    breath(p: THREE.Vector3, fwd: THREE.Vector3): void {
      if (R() >= BREATH.odds) return;
      const h = hypot(fwd.x, fwd.z) || 1;
      jet(FX.breath, p.x, p.y, p.z, fwd.x / h, 0, fwd.z / h, 1, BREATH.jet);
    },
  },
  { mats: M, uTime: GU.uTime, uRage: GU.uRage, detail: BOSS_DETAIL },
);
scene.add(boss.root);
boss.root.scale.setScalar(BOSS_DEF.scale);
boss.shown = false;
const { step: STEP, hurt: HURT, fall: FALL } = BOSS_FX;
const V = { seq: -1, deadT: 0, fell: false, x: 0, z: 0 };

/** Per display frame; `dt` 0 while paused, `a` = loop.alpha. */
export function bossView(dt: number, a: number): void {
  const i = bossIndex();
  const alive = i >= 0 && Z.state[i] !== ZSTATE.dying;
  if (G.bossId < 0) {
    boss.shown = false;
    V.seq = BOSS.seq;
    return;
  }
  if (V.seq !== BOSS.seq) {
    V.seq = BOSS.seq;
    boss.play(BOSS.chargeT > 0 ? 'charge' : BOSS.act);
  } else if (alive && BOSS.chargeT > 0 && boss.act !== 'charge') {
    boss.play('charge');
  } else if (alive && BOSS.chargeT <= 0 && boss.act === 'charge') {
    boss.play(BOSS.act);
  }
  if (alive && zHiddenByFog(i)) boss.shown = false;
  else if (alive) follow(i, dt, a);
  else if (G.bossDead) fall(dt);
}
function follow(i: number, dt: number, a: number): void {
  const x = lerp(Z.px[i], Z.x[i], a);
  const z = lerp(Z.pz[i], Z.z[i], a);
  if (!boss.shown) {
    boss.shown = true;
    boss.root.rotation.set(0, 0, 0);
    V.deadT = 0;
    V.fell = false;
    V.x = x;
    V.z = z;
  }
  const moved = hypot(x - V.x, z - V.z);
  V.x = x;
  V.z = z;
  boss.root.position.set(x, groundY(x, z), z);
  boss.root.rotation.y = lerpAngle(Z.pyaw[i], Z.yaw[i], a);
  boss.update(dt, moved / BOSS_DEF.scale);
  boss.hurt = Math.max(0, boss.hurt - dt * HURT.fade);
  if (G.time - Z.hitT[i] < HURT.window) boss.hurt = HURT.flash;
  bossHp.value = Z.hp[i] / Z.mhp[i];
}
function fall(dt: number): void {
  if (!boss.shown) return;
  if (boss.act !== 'die') boss.play('die');
  boss.hurt = 0;
  boss.update(dt, 0);
  V.deadT += dt;
  const t = V.deadT;
  const p = boss.root.position;
  boss.root.rotation.x = -Math.min(FALL.maxTilt, t * t * FALL.tilt);
  p.y = groundY(p.x, p.z) - Math.max(0, t - FALL.sinkAt) * FALL.sink;
  if (t < FALL.dustUntil && R() < FALL.dustOdds) {
    const { n, spd, size } = FALL.dust;
    fxDust(p.x + (R() - 0.5) * FALL.dustArea, p.z + (R() - 0.5) * FALL.dustArea, n, spd, size);
  }
  if (t > FALL.slamAt && !V.fell) slam(p);
  if (t > FALL.hideAt) boss.shown = false;
}
function slam(p: THREE.Vector3): void {
  V.fell = true;
  const z = p.z - FALL.slamBack;
  const { n, spd, size, life } = FALL.slamDust;
  fxShock(p.x, z, FALL.shock, false);
  fxDust(p.x, z, n, spd, size, life);
  camShake(FALL.slamShake);
  slamAt(p.x, z);
}
