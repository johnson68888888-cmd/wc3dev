// Boss view: plays the animation the sim chose, footstep / breath effects, death fall, boss health bar.
import { lerp, lerpAngle } from '@wc3dev/core';
import type * as THREE from 'three';
import { camShake } from './render.js';
import { makeBoss } from './models.js';
import { emit, FX, fxDust, fxShock, R, Snd } from './fx.js';
import { inView } from './zombie-view.ts';
import { BOSS_DEF } from './data/zombies.ts';
import { Z } from './zombies.ts';
import { BOSS, bossIndex } from './boss.ts';
import { G } from './game.ts';

// gameplay moments (impact, roar) come from the sim as events; these callbacks are looks only
export const boss = makeBoss({
  step(p: THREE.Vector3): void {
    fxDust(p.x, p.z, 8, 1.6, 0.9);
    Snd.thump(0.5);
    if (inView(p.x, 1, p.z, 3)) camShake(0.12);
  },
  impact(): void {},
  roar(): void {},
  breath(p: THREE.Vector3, fwd: THREE.Vector3): void {
    if (R() >= 0.6) return;
    const h = Math.hypot(fwd.x, fwd.z) || 1;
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
});
boss.root.scale.setScalar(BOSS_DEF.scale);
boss.root.visible = false;
const V = { seq: -1, deadT: 0, fell: false, x: 0, z: 0 };

/** Per display frame; `dt` 0 while paused, `a` = loop.alpha. */
export function bossView(dt: number, a: number): void {
  const i = bossIndex();
  const alive = i >= 0 && Z.state[i] !== 2;
  if (G.bossId < 0) {
    boss.root.visible = false;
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
  if (!boss.root.visible) {
    boss.root.visible = true;
    boss.root.rotation.set(0, 0, 0);
    V.deadT = 0;
    V.fell = false;
    V.x = x;
    V.z = z;
  }
  const moved = Math.hypot(x - V.x, z - V.z);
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
  if (!boss.root.visible) return;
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
  if (t > 7) boss.root.visible = false;
}
