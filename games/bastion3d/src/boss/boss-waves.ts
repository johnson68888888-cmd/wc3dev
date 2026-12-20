// Boss schedules and the simultaneous counterattack when the Hell hive falls.
import { BLD } from '../buildings/buildings.ts';
import { HELL_FATHER } from '../data/father.ts';
import { HELL, WAVE_DEF as W } from '../data/game.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { nearestFree } from '../world/flow.ts';
import { cellIdx, cellX, cellZ } from '../world/grid.ts';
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

/** Keep the pair on separate cells within the former 6x6 footprint, even when crowd slots open late. */
function ruinCell(id: number, side: number): number {
  const b = BLD[id];
  return nearestFree(cellIdx(b.x + side * 1.5, b.z + 0.5));
}

/** Reserve both slots together before admitting any ordinary soldiers. The Father is first in the saved queue. */
export function releaseRuinBosses(): boolean {
  const id = G.siege.ruin;
  if (id === undefined) return true;
  const king = G.bossId < 0 && !G.bossDead;
  const first = G.spawnQ[0];
  const father = first?.elite === ZRANK.father;
  if (Z.n + Number(king) + Number(father) > MAXZ) return false;
  if (king) {
    const c = ruinCell(id, -1);
    if (c < 0) return false;
    bossOut(cellX(c), cellZ(c), true);
  }
  if (father) {
    if (!arriveFather(first.side)) return false;
    G.spawnQ.shift();
  }
  return true;
}

/** Both the warning and the spawn use the same point. */
export function fatherGate(side: number): number {
  if (G.siege.ruin !== undefined) return ruinCell(G.siege.ruin, 1);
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
