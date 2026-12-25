// Winning a whole neutral domain: what is still to do there, the prize, and the boon that stays for the match.
import { DOMAIN_BOON, DOMAIN_PRIZE, MARCH_SHARE } from '../data/domain-boon.ts';
import type { DomainId } from '../data/domains.ts';
import { lootRoll } from '../gear/loot.ts';
import { IN, runGain } from '../meta/run-stats.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { deposit } from '../sim/storage.ts';
import { DOMAINS, type DomainSpot } from '../world/domain-ground.ts';
import { LAYER } from './layer-gen.ts';

/** 0 before it is won. */
const share = (id: DomainId): number => G.scn.won[id] ?? 0;
/** The boon of domain `id` now, in its own measure (data/domain-boon.ts). */
export const domainBoon = (id: DomainId): number => DOMAIN_BOON[id] * share(id);
/** The part of its boon that domain `d` brings. */
export const boonShare = (d: DomainSpot): number => (d.march ? MARCH_SHARE : 1);
export const domainWon = (d: DomainSpot): boolean => share(d.id) > 0;

/** Packs of domain `d` never put down yet, and its landmarks not ours now. */
export function domainLeft(d: DomainSpot): { packs: number; sites: number } {
  let packs = 0;
  for (const k of d.camps) if ((G.scn.camp[k] ?? -1) >= 0 && !G.scn.routed[k]) packs++;
  let sites = 0;
  for (const k of d.sites) if (LAYER.doc?.sites[k]?.kind !== 'seat' && !G.scn.own[k]) sites++;
  return { packs, sites };
}
function win(d: DomainSpot, row: number): void {
  const prize = DOMAIN_PRIZE[d.march ? 'march' : 'whole'];
  G.scn.won[d.id] = boonShare(d);
  const gold = deposit(HUMAN, 'gold', prize.gold);
  runGain(IN.camp, gold, 0);
  for (let k = 0; k < prize.rolls; k++) lootRoll(prize.loot, d.x + 3 * k, d.z);
  EV.emit(E.domainWon, d.x, 0, d.z, gold, row);
}
/** Now and then: remembers the packs that fell (others may take their place later) and whose domain is won. */
export function domainStep(): void {
  const { camp, routed } = G.scn;
  for (let row = 0; row < DOMAINS.length; row++) {
    const d = DOMAINS[row];
    if (domainWon(d)) continue;
    for (const k of d.camps) if (G.camps[camp[k]]?.left === 0) routed[k] = 1;
    const { packs, sites } = domainLeft(d);
    if (packs + sites === 0) win(d, row);
  }
}
