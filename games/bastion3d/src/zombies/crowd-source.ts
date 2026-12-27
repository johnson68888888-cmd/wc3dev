// Ordinary attackers only. Publish once per logical step, even while the camera or the interpolation clock moves.
import { angDiff } from '@wc3dev/core';
import { PREFS } from '../app/prefs.ts';
import { ZOMBIE_VIEW } from '../data/view.ts';
import { statusPose, ZSTYLE } from '../data/zombie-pose.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { roundDue } from '../fx/line-impact.ts';
import { G } from '../sim/game-state.ts';
import { aloft } from './aloft.ts';
import { MAXZ, Z, ZSTATE } from './zombies.ts';

/** Motion style (ZSTYLE) packed into aBlend.y so each zombie archetype walks and attacks distinctly. */
export function zombieStyle(type: number, rank: number): number {
  if (rank === ZRANK.ram) return ZSTYLE.ram;
  if (rank === ZRANK.bloat) return ZSTYLE.bloat;
  if (type === ZTYPE.fat || rank === ZRANK.leader) return ZSTYLE.heavy;
  if (type === ZTYPE.runner) return ZSTYLE.runner;
  return ZSTYLE.walker;
}

export function tint(i: number, dead: boolean, m: { r: number; g: number; b: number }): void {
  const k = i * 3;
  const frozen = !dead && Z.stun[i] > 0 && Z.slow[i] > 0;
  const chilled = !dead && !frozen && Z.slow[i] > 0;
  m.r = Z.tint[k] * (frozen ? 0.55 : chilled ? 0.84 : 1);
  m.g = Z.tint[k + 1] * (frozen ? 1.22 : chilled ? 0.98 : 1);
  m.b = Z.tint[k + 2] * (frozen ? 1.95 : chilled ? 1.32 : 1);
}

/** Health bar setting: all zombies, recently hit hurt ones, or none (hero only). */
export function barShown(i: number): boolean {
  if (PREFS.hpBars === 'always') return true;
  return PREFS.hpBars === 'hurt' && Z.hp[i] < Z.mhp[i] && G.time - Z.hitT[i] < ZOMBIE_VIEW.barT;
}

export const MEMBER_FLOATS = 20;
export class CrowdSource {
  readonly values = new Float32Array(MEMBER_FLOATS * MAXZ);
  private readonly rgb = { r: 0, g: 0, b: 0 };
  n = 0;
  base = 0;

  push(i: number): void {
    const d = this.values;
    const j = MEMBER_FLOATS * this.n++;
    d[j] = Z.px[i];
    d[j + 1] = Z.pz[i];
    d[j + 2] = Z.pyaw[i];
    d[j + 3] = Z.pph[i];
    d[j + 4] = Z.x[i];
    d[j + 5] = Z.z[i];
    d[j + 6] = Z.pyaw[i] + angDiff(Z.pyaw[i], Z.yaw[i]);
    d[j + 7] = Z.ph[i];
    d[j + 8] = Z.mode[i];
    d[j + 9] = Z.mt[i];
    d[j + 10] = Z.vr[i];
    d[j + 11] = Z.sc[i];
    const dead = Z.state[i] === ZSTATE.dying;
    const age = G.time - Z.hitT[i];
    const rgb = this.rgb;
    tint(i, dead, rgb);
    d[j + 12] = rgb.r;
    d[j + 13] = rgb.g;
    d[j + 14] = rgb.b;
    d[j + 15] = dead ? 0 : statusPose(0, Z.burn[i] > 0, Z.stun[i] > 0);
    d[j + 16] = age;
    d[j + 17] = age < 0.01 ? roundDue(Z.id[i]) : 0;
    d[j + 18] = dead ? -1 : barShown(i) ? Z.hp[i] / Z.mhp[i] : -2;
    d[j + 19] = aloft(Z.id[i]);
  }
  write(queue: GPUQueue, dest: GPUBuffer, base: number): number {
    this.base = base;
    if (this.n) queue.writeBuffer(dest, base * MEMBER_FLOATS * 4, this.values, 0, this.n * MEMBER_FLOATS);
    return base + this.n;
  }
}
