// Boss view: plays the animation the sim chose, footstep / breath effects, death fall, boss health bar.
import { BruteRig } from '@wc3dev/brute';
import { hypot, lerp, lerpAngle } from '@wc3dev/core';
import type * as THREE from 'three/webgpu';
import { bossIndex } from './boss.ts';
import { BOSS } from './boss-state.ts';
import { camShake, inView } from './camera.ts';
import { BOSS_DETAIL } from './data/view.ts';
import { BOSS_DEF } from './data/zombies.ts';
import { fxShock } from './fx.ts';
import { G } from './game-state.ts';
import { M } from './materials.ts';
import { emit, FX, fxDust, R } from './particles.ts';
import { scene } from './render.ts';
import { Snd } from './sound.ts';
import { GU } from './uniforms.ts';
import { Z, ZSTATE } from './zombies.ts';

export const boss = new BruteRig(
  {
    step(p: THREE.Vector3): void {
      fxDust(p.x, p.z, 8, 1.6, 0.9);
      Snd.thump(0.5);
      if (inView(p.x, 1, p.z, 3)) camShake(0.12);
    },
    breath(p: THREE.Vector3, fwd: THREE.Vector3): void {
      if (R() >= 0.6) return;
      const h = hypot(fwd.x, fwd.z) || 1;
      const fx = (fwd.x / h) * 3;
      const fz = (fwd.z / h) * 3;
      emit(
        FX.breath,
        p.x,
        p.y,
        p.z,
        fx + (R() - 0.5),
        -0.6 + R() * 0.5,
        fz + (R() - 0.5),
        1 + R() * 0.6,
        0.35 + R() * 0.3,
      );
    },
  },
  { mats: M, uTime: GU.uTime, uRage: GU.uRage, detail: BOSS_DETAIL },
);
scene.add(boss.root);
boss.root.scale.setScalar(BOSS_DEF.scale);
boss.shown = false;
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
    boss.play(BOSS.act);
  }
  if (alive) follow(i, dt, a);
  else if (G.bossDead) fall(dt);
}
const bossBar = (): HTMLElement | null => document.getElementById('v-boss');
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
  boss.root.position.set(x, 0, z);
  boss.root.rotation.y = lerpAngle(Z.pyaw[i], Z.yaw[i], a);
  boss.update(dt, moved / BOSS_DEF.scale);
  boss.hurt = Math.max(0, boss.hurt - dt * 2);
  if (G.time - Z.hitT[i] < 0.05) boss.hurt = 0.4;
  const bar = bossBar();
  if (bar) bar.style.width = `${((100 * Z.hp[i]) / Z.mhp[i]).toFixed(1)}%`;
}
function fall(dt: number): void {
  if (!boss.shown) return;
  boss.update(dt, 0);
  V.deadT += dt;
  const t = V.deadT;
  const p = boss.root.position;
  boss.root.rotation.x = -Math.min(1.35, t * t * 0.9);
  p.y = -Math.max(0, t - 2) * 0.8;
  if (t < 2 && R() < 0.5) fxDust(p.x + (R() - 0.5) * 3, p.z + (R() - 0.5) * 3, 2, 2, 1.2);
  if (t > 1.45 && !V.fell) {
    V.fell = true;
    fxShock(p.x, p.z - 2.5, 12, false);
    fxDust(p.x, p.z - 2.5, 60, 5, 1.6, 2.5);
    camShake(0.8);
    Snd.slam();
  }
  if (t > 7) boss.shown = false;
}
