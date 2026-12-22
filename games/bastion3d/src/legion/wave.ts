// Assign a bounded vanguard inside the existing wave budget, including accelerated Hell waves.
import { HOST, HOST_BOSSES, HOST_WAVES } from '../data/legion.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { G } from '../sim/game-state.ts';
import { Z } from '../zombies/zombies.ts';

export function musterHost(first: number, wave: number): void {
  const waves = G.rules.waves;
  const start = Math.min(3, waves);
  if (wave < start) return;
  const span = waves - start + 1;
  const bossStart = Math.min(waves, Math.max(6, waves - 6));
  const q = G.spawnQ;
  const end = q.length;
  let at = first + Math.floor((end - first) / 4);
  function seat(slot: number): void {
    while (at < end && (q[at].elite || q[at].at !== undefined || q[at].host)) at++;
    if (at >= end) return;
    const row = q[at++];
    row.host = slot;
    row.type = HOST[slot - 1].height >= 3 ? ZTYPE.fat : ZTYPE.walker;
  }
  for (let j = 0; j < HOST_BOSSES.length; j++) {
    if (wave === bossStart + Math.floor(((waves - bossStart + 1) * j) / 4)) seat(HOST_BOSSES[j]);
  }
  const size = HOST_WAVES.length;
  const begin = Math.floor(((wave - start) * size) / span);
  const limit = Math.floor(((wave - start + 1) * size) / span);
  for (let j = begin; j < limit; j++) seat(HOST_WAVES[j]);
}
export function enlist(i: number, slot: number): void {
  const unit = HOST[slot - 1];
  const base = ZT[Z.type[i]];
  Z.host[i] = slot;
  Z.hp[i] = Z.mhp[i] = (Z.mhp[i] * unit.hp * Math.min(1, 0.35 * G.diff)) / base.hp;
  Z.sc[i] = Math.min(2.4, unit.height / (Z.type[i] === ZTYPE.fat ? 2.66 : 1.9));
  G.cohorts[Z.id[i]] = { move: -1, ready: [0, 0, 0, 0], reach: 0, hits: [], count: 0, marks: {}, after: [] };
}
