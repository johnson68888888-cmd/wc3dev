// Soul stones in play (data/stones.ts): the stock, stones from great kills and fused shards, sockets and their
// bonus. No DOM.
import { HERO } from '../data/hero.ts';
import { STONE, STONE_KEYS, STONES, type StoneDef, type StoneKey } from '../data/stones.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import type { Gear } from './gear.ts';

/** One random stone into the stock (loot stream). */
function gainStone(x: number, z: number): void {
  const k = Math.floor(SR.loot() * STONE_KEYS.length);
  G.stones[STONE_KEYS[k] as StoneKey]++;
  EV.emit(E.stoneGot, x, 0, z, 0, k);
}

/** A kill of loot source `key` at (x, z) may also yield a stone (one draw where stones drop). */
export function stoneRoll(key: string, x: number, z: number): void {
  const odds = key in STONES.drop ? STONES.drop[key as keyof typeof STONES.drop] : 0;
  if (odds > 0 && SR.loot() < odds) gainStone(x, z);
}

/** Shards fuse into stones while there are enough. */
export function fuseShards(): void {
  while (G.mats.shard >= STONES.fuse) {
    G.mats.shard -= STONES.fuse;
    gainStone(G.hero.x, G.hero.z);
  }
}

/** The stone kind to put in g's socket next: the first kind after the one in it that is in stock, or null (empty). */
export function nextStone(g: Gear): StoneKey | null {
  const from = g.sock ? STONE_KEYS.indexOf(g.sock) + 1 : 0;
  for (let k = from; k < STONE_KEYS.length; k++) if (G.stones[STONE_KEYS[k] as StoneKey] > 0) return STONE_KEYS[k];
  return null;
}

/** Turns g's socket to the next stone in stock (or empties it); the stone taken out goes back to the stock. */
export function socketTurn(g: Gear): void {
  const next = nextStone(g);
  if (g.sock) G.stones[g.sock]++;
  if (next) G.stones[next]--;
  g.sock = next;
}

/** The distinct stone kinds socketed in what the hero carries, each once. */
export function socketedBonus(): StoneDef[] {
  const kinds = new Set<StoneKey>();
  for (let s = 0; s < HERO.slots; s++) {
    const it = G.hero.items[s];
    if (typeof it === 'object' && it?.sock) kinds.add(it.sock);
  }
  return [...kinds].map((k) => STONE[k]);
}
