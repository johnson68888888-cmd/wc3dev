// The ninth wave brings the king on Hell. The Father uses the normal saved queue for his separate final assault.
import { HELL_FATHER } from '../data/father.ts';
import { HELL, WAVE_DEF as W } from '../data/game.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { cellX, cellZ } from '../world/grid.ts';
import { spawnFather } from '../zombies/father.ts';
import { spawnable } from '../zombies/wave-sides.ts';
import { MAXZ, Z } from '../zombies/zombies.ts';
import { bossOut, lairDoor } from './boss-lair.ts';
import { inHell } from './hell.ts';

export function scheduleBoss(k: number, main: number, sides: readonly number[]): void {
  const hell = inHell();
  const king = k === (hell ? HELL.kingWave : G.rules.waves);
  if (!king && !(hell && k === HELL.waves)) return;
  const side = main >= 0 ? main : sides[Math.floor(SR.waves() * sides.length)];
  if (king) {
    G.bossSpawnT = G.time + W.bossDelay;
    G.bossSide = side;
  } else {
    G.spawnQ.push({ side, type: ZTYPE.fat, elite: ZRANK.father, t: G.time + HELL_FATHER.delay, wave: k });
  }
}

/** Both the warning and the spawn use the same open lane. The king alone occupies the hive. */
export function fatherGate(side: number): number {
  for (let k = 0; k < 4; k++) {
    const cells = G.sideCells[(side + k) % 4];
    if (!cells?.length) continue;
    const start = cells.length >> 1;
    for (let n = 0; n < cells.length; n++) {
      const c = cells[(start + n) % cells.length];
      if (spawnable(c)) return c;
    }
  }
  return -1;
}

export function arriveFather(side: number): boolean {
  const c = fatherGate(side);
  if (c < 0) return false;
  const j = spawnFather(cellX(c), cellZ(c), true);
  if (j < 0) return false;
  Z.yaw[j] = Z.pyaw[j] = Math.atan2(G.campX - Z.x[j], G.campZ - Z.z[j]);
  Z.think[j] = 0;
  EV.emit(E.fatherRise, Z.x[j], 0, Z.z[j]);
  return true;
}

/** The boss comes out of its lair when one stands (boss-lair.ts), else from a cell of its side. */
export function spawnBoss(): void {
  if (!G.bossSpawnT || G.time < G.bossSpawnT || G.bossId >= 0 || Z.n >= MAXZ) return;
  const lair = lairDoor();
  if (lair) {
    bossOut(lair.x, lair.z, false);
    return;
  }
  let cells = G.sideCells[G.bossSide];
  for (let k = 1; !cells?.length && k < 4; k++) cells = G.sideCells[(G.bossSide + k) % 4];
  if (!cells?.length) return;
  const c = cells[Math.floor(SR.waves() * cells.length)];
  bossOut(cellX(c), cellZ(c), false);
}
