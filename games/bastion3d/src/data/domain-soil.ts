// The ground of the neutral domains (view only): which baked tile each lies on, and what grows there.
import type { DomainId } from './domains.ts';

export interface DomainSoil {
  /** Layer of the baked ground set (render/bake.ts). */
  readonly tile: 'cinder' | 'mould' | 'seabed' | 'marble' | 'astral';
  /** Metres one tile covers. */
  readonly size: number;
  /** Laid at two sizes at once, which hides that it repeats; stones laid in order must not be. */
  readonly loose: boolean;
  /** Share of the grass that would grow there, and how high the rest stands. */
  readonly grass: number;
  readonly height: number;
  /** Loose stones lie about. */
  readonly rocks: boolean;
}
export const DOMAIN_SOIL: Readonly<Record<DomainId, DomainSoil>> = {
  canyon: { tile: 'cinder', size: 9, loose: false, grass: 0, height: 1, rocks: true },
  grove: { tile: 'mould', size: 7, loose: true, grass: 1, height: 1.5, rocks: true },
  court: { tile: 'seabed', size: 9, loose: true, grass: 0.06, height: 0.8, rocks: false },
  sky: { tile: 'marble', size: 10, loose: false, grass: 0.03, height: 0.7, rocks: false },
  arcane: { tile: 'astral', size: 10, loose: false, grass: 0.03, height: 0.7, rocks: false },
};
/** `fade`: metres inside its border over which a domain's ground takes over, broken by the lie of the land (`ragged`,
 *  height over height); the lit parts of a tile glow `glow` times as bright as they are, breathing by `breath` at
 *  `rate` rad/s;
 *  `snow`: share of the snow that stays. */
export const SOIL_LOOK = { fade: 7, ragged: 1.6, glow: 1.5, breath: 0.22, rate: 0.7, snow: 0.35 } as const;
