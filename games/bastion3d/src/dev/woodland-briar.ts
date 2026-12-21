// The crowned stag's passive aura: where he stands the forest floor grows thorns. They sprout on fixed world cells
// within the radius, swell and bleed as his heartbeat runs out through them, and wither where he has walked on. There
// is no ring and no light: the ragged edge of the thorns is the edge of the aura.
import type * as T from 'three/webgpu';
import { BRIAR_AURA as AURA, WITHER } from '../data/thornwood-skills.ts';
import { dice } from '../fx/cards.ts';
import type { Moment, WoodlandFx } from './woodland-fx.ts';
import { heartbeat } from './woodland-lights.ts';
import { creeper, driveUp, SPENT, thorn } from './woodland-thorns.ts';

/** Cells along one side of the remembered window, a power of two; it reaches well past the thorns he left behind. */
const EDGE = 32;
const cellOf = (v: number) => Math.floor(v / AURA.cell);

export class BriarAura {
  /** How far each cell's thorns have grown, 0..1, and how far they have withered, 0..`SPENT`. */
  private readonly grown = new Float32Array(EDGE * EDGE);
  private readonly dead = new Float32Array(EDGE * EDGE);

  draw(fx: WoodlandFx, m: Moment, root: T.Object3D): void {
    const { x, z } = root.position;
    const cx = cellOf(x) - EDGE / 2;
    const cz = cellOf(z) - EDGE / 2;
    for (let i = cx; i < cx + EDGE; i++)
      for (let j = cz; j < cz + EDGE; j++) {
        const k = i * 911 + j;
        if (dice(k, 1) > AURA.share) continue;
        const px = (i + 0.1 + 0.8 * dice(k, 2)) * AURA.cell;
        const pz = (j + 0.1 + 0.8 * dice(k, 3)) * AURA.cell;
        const far = Math.hypot(px - x, pz - z);
        const slot = (i & (EDGE - 1)) * EDGE + (j & (EDGE - 1));
        if (this.live(m, slot, k, far)) fx.ground.strike(px, pz, 0.55, 0.4);
        if (this.grown[slot] > 0) this.sprout(fx, m, k, slot, px, pz, far);
      }
  }

  /** Grows or withers one cell; true as it breaks the ground. */
  private live(m: Moment, slot: number, k: number, far: number): boolean {
    const { grown, dead } = this;
    const span = AURA.life * (0.7 + 0.6 * dice(k, 4));
    const near = far < AURA.radius * (0.84 + 0.16 * dice(k, 5)) && (m.t / span + dice(k, 6)) % 1 < 0.8;
    if (m.jump) {
      grown[slot] = near ? 1 : 0;
      dead[slot] = 0;
      return near;
    }
    if (dead[slot] > 0 || (!near && grown[slot] > 0)) {
      dead[slot] += m.dt / WITHER;
      if (dead[slot] >= SPENT) grown[slot] = dead[slot] = 0;
      return false;
    }
    if (!near) return false;
    const fresh = grown[slot] === 0;
    grown[slot] = Math.min(1, grown[slot] + m.dt / AURA.grow);
    return fresh && grown[slot] > 0;
  }

  /** One or two thorns and now and then a creeper: mostly knee high, a few up to a man's head. */
  private sprout(fx: WoodlandFx, m: Moment, k: number, slot: number, x: number, z: number, far: number) {
    const dead = this.dead[slot];
    const up = driveUp(this.grown[slot]);
    // the beat leaves his chest and runs outward through the thorns
    const beat = (heartbeat(m.t - far * 0.05, 0) - 0.48) / 0.35;
    const out = up * (0.84 + 0.16 * beat);
    const wet = 0.25 + 0.7 * beat;
    const size = 0.65 + 1.45 * dice(k, 7) ** 2.2;
    const yaw = dice(k, 8) * 6.283;
    thorn(fx, 'spire', x, z, size, out, yaw, 0.1 + 0.5 * dice(k, 9), dead, wet);
    if (dice(k, 10) < 0.55)
      thorn(fx, 'spire', x + Math.cos(yaw) * 0.35, z - Math.sin(yaw) * 0.35, size * 0.6, out, yaw + 2, 0.45, dead, wet);
    if (dice(k, 11) < 0.45) creeper(fx, x, z, 1 + 0.9 * dice(k, 12), up, yaw, dead, wet);
  }
}
