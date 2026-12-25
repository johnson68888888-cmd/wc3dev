// The ground of the neutral domains on the map there is: where each lies, and which cells are whose. Planned before
// the terrain, which stays low, level and dry there; its border follows once its landmarks stand.
import type { DomainId } from '../data/domains.ts';
import { frontReserved } from './front-grid.ts';
import { cellIdx, cellX, cellZ, HALF, N, NN } from './grid.ts';

export interface DomainSpot {
  readonly id: DomainId;
  readonly x: number;
  readonly z: number;
  readonly r: number;
  /** Its ground is all on this level. */
  readonly lv: 0 | 1;
  /** Radians, the way from the player's base through its middle: x = sin, z = cos. */
  readonly away: number;
  /** Whether all of the circle is its own; else it holds only what lies round its landmarks. */
  readonly whole: boolean;
  /** Only its march (data/domains.ts). */
  readonly march: boolean;
  /** Circles of ground its landmarks and camps have taken. */
  readonly held: { x: number; z: number; r: number }[];
  /** Rows of LAYER.sites and LAYER.camps that are its. */
  readonly sites: number[];
  readonly camps: number[];
}
export const DOMAINS: DomainSpot[] = [];
/** Row in DOMAINS + 1 of the domain a cell lies in; 0: nobody's. */
export let gDomain = new Uint8Array(0);

export function domainsReset(plan: readonly DomainSpot[]): void {
  DOMAINS.length = 0;
  DOMAINS.push(...plan);
  gDomain = new Uint8Array(NN);
  floor = new Int8Array(NN).fill(-1);
  // where two meet, the first keeps the ground
  for (const d of DOMAINS.toReversed()) cellsRound({ x: d.x, z: d.z, r: d.r + 3 }, (c) => (floor[c] = d.lv));
}
let floor = new Int8Array(0);
/** The level of the ground kept even and dry for a domain, -1: none is. */
export const domainFloor = (c: number): number => floor[c];
/** The circles that make up domain `d`. */
export const domainRounds = (d: DomainSpot): readonly { x: number; z: number; r: number }[] =>
  d.whole ? [d, ...d.held] : d.held;
/** Calls `visit` for every cell whose middle lies less than `r` metres from (x, z). */
export function cellsRound({ x, z, r }: { x: number; z: number; r: number }, visit: (c: number) => void): void {
  if (r <= 0) return;
  const near = (v: number): [number, number] => [
    Math.max(0, Math.floor(v - r + HALF)),
    Math.min(N - 1, Math.floor(v + r + HALF)),
  ];
  const [x0, x1] = near(x);
  const [z0, z1] = near(z);
  for (let j = z0; j <= z1; j++)
    for (let i = x0; i <= x1; i++) {
      const c = j * N + i;
      if ((x - cellX(c)) ** 2 + (z - cellZ(c)) ** 2 < r ** 2) visit(c);
    }
}
export function drawBorders(): void {
  gDomain.fill(0);
  // where two meet, the first keeps the ground
  for (let k = DOMAINS.length - 1; k >= 0; k--)
    for (const round of domainRounds(DOMAINS[k]))
      cellsRound(round, (c) => {
        if (!frontReserved(c)) gDomain[c] = k + 1;
      });
}
export function domainAt(x: number, z: number): DomainSpot | undefined {
  const c = cellIdx(x, z);
  return c < 0 ? undefined : DOMAINS[gDomain[c] - 1];
}
/** Stands in no domain: whoever keeps off a domain's border keeps off all that is in it. */
export const atLarge = (o: { x: number; z: number }): boolean => !domainAt(o.x, o.z);
/** Whether a domain lies within `r` metres of (x, z). */
export function nearDomain(x: number, z: number, r: number): boolean {
  const close = (o: { x: number; z: number; r: number }): boolean => Math.hypot(o.x - x, o.z - z) < o.r + r;
  return DOMAINS.some((d) => domainRounds(d).some(close));
}
