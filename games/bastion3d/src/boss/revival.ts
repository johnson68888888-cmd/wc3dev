// Endless Hell: one paid resurrection at a time, after both original bosses have fallen.
import { HORDE_F as H } from '../ai/horde-state.ts';
import { BLD } from '../buildings/buildings.ts';
import { HELL, ENDLESS as R } from '../data/game.ts';
import type { Sovereign, TrialState } from '../data/siege.ts';
import { G } from '../sim/game-state.ts';
import { canPay, pay } from '../sim/wallet.ts';
import { cellIdx } from '../world/grid.ts';
import { MAXZ, Z } from '../zombies/zombies.ts';
import { bossOut, nestDoor } from './boss-lair.ts';
import { bossReset } from './boss-state.ts';
import { arriveFather } from './boss-waves.ts';

function fund(t: TrialState): void {
  const i = t.waiting.findIndex((q) => q.wave <= G.wave);
  if (i < 0) return;
  const kind = t.waiting[i].kind;
  const cost = R[kind];
  if (!canPay(H, cost)) return;
  pay(H, cost);
  t.waiting.splice(i, 1);
  t.active = { kind, remaining: cost.seconds, paused: false };
}
function emerge(kind: Sovereign, id: number): boolean {
  if (Z.n >= MAXZ) return false;
  const p = nestDoor(id);
  if (!p) return false;
  if (kind === 'father') return arriveFather(0, cellIdx(p.x, p.z));
  if (!G.bossDead) return false;
  bossReset();
  const old = G.bossId;
  bossOut(p.x, p.z, false);
  if (G.bossId === old) return false;
  G.bossDead = false;
  return true;
}
export function revivalStep(): void {
  const t = G.siege.trial;
  if (!t || G.over || G.wave <= HELL.waves || !t.kills.king || !t.kills.father || G.time < t.next) return;
  t.next = G.time + 1;
  const hive = BLD.find((b) => b.f === H && b.def.lair && b.alive && b.done);
  if (!hive) return;
  const altar = BLD.some((b) => b.f === H && b.alive && b.done && b.def.key === 'T03');
  if (!t.active) {
    if (altar) fund(t);
    return;
  }
  const a = t.active;
  a.paused = !altar;
  if (!altar) return;
  a.remaining = Math.max(0, a.remaining - 1);
  if (!a.remaining && emerge(a.kind, hive.id)) delete t.active;
}
