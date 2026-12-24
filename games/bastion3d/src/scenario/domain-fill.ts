// Puts each neutral power into its domain (data/domains.ts): its landmarks, its lord and its packs, each on the open
// level ground nearest to its post.
import { DOMAIN } from '../data/domains.ts';
import { type FrontierSite, OUTPOSTS, outpostName, WILDLIFE } from '../data/frontier.ts';
import { HALL_POSTS, isHallSite } from '../data/hall-posts.ts';
import { lordCamp } from '../data/lords.ts';
import type { MapLayer } from '../data/map-layer.ts';
import { DOMAINS, type DomainSpot } from '../world/domain-ground.ts';
import { HALF } from '../world/grid.ts';
import type { Clearing } from './clearing.ts';
import { hoardOf, seated } from './hall-sites.ts';
import { siteRadius } from './site-ground.ts';

type Site = MapLayer['sites'][number];
type Camp = MapLayer['camps'][number];
interface Spot {
  x: number;
  z: number;
}
/** What there is, and where; one list beside the other. */
export interface Field {
  readonly sites: Site[];
  readonly spots: Spot[];
  readonly camps: Camp[];
  readonly beds: Spot[];
}
/** Ground a pack needs, m. */
const DEN = 6;
/** Ground round a landmark that is still the domain's, m. */
const YARD = 5;
const part = (p: Spot): Site['at'] => [p.x / HALF, p.z / HALF];

export function fillDomains(pick: Clearing, out: Field): void {
  for (const d of DOMAINS) settle(d, pick, out);
}
function settle(d: DomainSpot, pick: Clearing, out: Field): void {
  const def = DOMAIN[d.id];
  const { sites, packs } = (d.march && def.march) || def;
  const claim = (turn: number, share: number, r: number): Spot | undefined => {
    const way = d.away - (turn * Math.PI) / 180;
    const p = pick.nearest(d.x + Math.sin(way) * share * d.r, d.z + Math.cos(way) * share * d.r, r);
    if (p) d.held.push({ ...p, r: r + YARD });
    return p;
  };
  const build = ([key, turn, share]: readonly [FrontierSite, number, number]): void => {
    const p = claim(turn, share, siteRadius({ appearance: key }));
    if (!p) return;
    const spot = seated({ appearance: key }, p);
    d.sites.push(out.sites.length);
    out.spots.push(spot);
    out.sites.push({
      ...{ id: `field-${key}`, appearance: key, kind: OUTPOSTS[key], name: outpostName(key), at: part(spot) },
      ...(isHallSite(key) ? hoardOf(key) : {}),
    });
  };
  const bed = (p: Spot | undefined, camp: Omit<Camp, 'at'>): void => {
    if (!p) return;
    d.camps.push(out.camps.length);
    out.beds.push(p);
    out.camps.push({ ...camp, at: part(p) });
  };
  if (def.lord && !d.march) {
    const [id, turn, share] = def.lord;
    bed(claim(turn, share, lordCamp(id)?.arena ?? DEN), { id, tier: 2, boss: true });
  }
  sites.forEach(build);
  for (const [wild, turn, share] of packs)
    bed(claim(turn, share, DEN), { id: `wild-${wild}`, tier: WILDLIFE[wild].tier, wild });
}
/** The guards at its halls' doors are the domain's too. `first`: the row of the first of them. */
export function enlistHalls(first: number, camps: readonly Camp[]): void {
  for (let k = first; k < camps.length; k++) {
    const { hall } = camps[k];
    if (!hall) continue;
    const { out } = HALL_POSTS[hall];
    if (out > 0) DOMAINS.find((d) => DOMAIN[d.id].sites.some(([key]) => key === hall))?.camps.push(k);
  }
}
/** Middles of the discs that open a way through the woods from every post of a domain to its middle. */
export function domainTrails(cut: (x: number, z: number) => void): void {
  for (const d of DOMAINS)
    for (const p of d.held) {
      const steps = Math.max(1, Math.ceil(Math.hypot(p.x - d.x, p.z - d.z) / 2));
      for (let k = 0; k <= steps; k++) cut(p.x + ((d.x - p.x) * k) / steps, p.z + ((d.z - p.z) * k) / steps);
    }
}
