// Saved state of the map layer (data/map-layer.ts), part of G: landmark owners and capture progress,
// cooldowns, fired triggers, fixed camps' rows in G.camps, live zones, and the night's blood moon and weather.

import type { DomainId } from '../data/domains.ts';
import type { SiteKind } from '../data/map-layer.ts';

/** The night's weather override (until dawn). */
export const WX = { none: 0, storm: 1, blizzard: 2 } as const;

export interface Scn {
  rim: { cell: number; kind: SiteKind }[];
  /** per landmark: 1 held by us (a cache: opened) */
  own: number[];
  /** A recruiting post was held at least once this match. */
  mercenaries: boolean;
  /** Game time at which the wild emperor of the sky forge fell for good, in his second form; 0: not yet. */
  emperorFell: number;
  /** per landmark: capture progress 0..1 */
  prog: number[];
  /** per landmark: tower shot / trap cooldown, s */
  cd: number[];
  /** per trigger: a one-time trigger (site, camp, bosses, time, night n, dawn n) already ran */
  fired: boolean[];
  /** per fixed camp: its index in G.camps, -1 when dropped (too near the command centre) */
  camp: number[];
  /** per fixed camp: 1 once it was put down, whoever lives there now */
  routed: number[];
  /** neutral domains won for good: the share of their boon they bring */
  won: Partial<Record<DomainId, number>>;
  /** bit k: zone k is on */
  zones: number;
  /** blood moon until dawn: zombie walking × (1 + surge) */
  surge: number;
  /** WX value until dawn */
  wx: number;
  /** seconds to the next storm bolt */
  stormT: number;
}

export const freshScn = (): Scn => ({
  rim: [],
  own: [],
  mercenaries: false,
  emperorFell: 0,
  prog: [],
  cd: [],
  fired: [],
  camp: [],
  routed: [],
  won: {},
  zones: 0,
  surge: 0,
  wx: WX.none,
  stormT: 0,
});
