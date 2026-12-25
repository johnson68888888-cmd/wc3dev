// Builds each neutral power's camp in its domain by the plan in data/domains.ts, its gate towards the player's base.
// Where the map leaves no such ground, a post moves to the nearest that is open and level.
import { DOMAIN, DOMAIN_GAP } from '../data/domains.ts';
import { OUTPOSTS, outpostName, WILDLIFE } from '../data/frontier.ts';
import { HALL_POSTS, isHallSite } from '../data/hall-posts.ts';
import type { MapLayer, Quarter } from '../data/map-layer.ts';
import { DOMAINS, type DomainSpot } from '../world/domain-ground.ts';
import { HALF } from '../world/grid.ts';
import type { Clearing } from './clearing.ts';
import { hoardOf } from './hall-sites.ts';
import { quarterTurn, siteRadius } from './site-ground.ts';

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
const DEN = 5;
/** Ground round a landmark that is still the domain's, m. */
const YARD = 3;
/** Metres the way from a gate is cut through the woods outside. */
const ROAD = 16;
const part = (p: Spot): Site['at'] => [p.x / HALF, p.z / HALF];

export function fillDomains(pick: Clearing, out: Field): void {
  for (const d of DOMAINS) settle(d, pick, out);
}
/** Which way the gate of `d` looks: the quarter nearest to the player's base. */
export const gateOf = (d: DomainSpot): Quarter =>
  (((Math.round((d.away + Math.PI) / (Math.PI / 2)) % 4) + 4) % 4) as Quarter;
function settle(d: DomainSpot, pick: Clearing, out: Field): void {
  const def = DOMAIN[d.id];
  const { sites, packs } = (d.march && def.march) || def;
  const gate = gateOf(d);
  const claim = (across: number, ahead: number, r: number): Spot | undefined => {
    const [dx, dz] = quarterTurn(across, ahead, gate);
    const p = pick.exact(d.x + dx, d.z + dz, r) ?? pick.nearest(d.x + dx, d.z + dz, r);
    if (p) d.held.push({ ...p, r: r + YARD });
    return p;
  };
  const build = ([key, across, ahead, turn]: (typeof sites)[number]): void => {
    const kind = OUTPOSTS[key];
    const p = claim(across, ahead, siteRadius({ appearance: key, kind }) - YARD);
    if (!p) return;
    d.sites.push(out.sites.length);
    out.spots.push(p);
    out.sites.push({
      ...{ id: `field-${key}`, appearance: key, kind, name: outpostName(key), at: part(p) },
      turn: ((turn + gate) % 4) as Quarter,
      ...(isHallSite(key) ? hoardOf(key) : {}),
    });
  };
  const bed = (p: Spot | undefined, camp: Omit<Camp, 'at'>): void => {
    if (!p) return;
    d.camps.push(out.camps.length);
    out.beds.push(p);
    out.camps.push({ ...camp, at: part(p) });
  };
  sites.forEach(build);
  if (def.lord && !d.march) {
    const [id, across, ahead] = def.lord;
    bed(claim(across, ahead, DEN), { id, tier: 2, boss: true });
  }
  for (const [wild, across, ahead] of packs)
    bed(claim(across, ahead, DEN), { id: `wild-${wild}`, tier: WILDLIFE[wild].tier, wild });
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
/** Discs that fell the woods of every yard, and those of the way from its gate to open country. */
export function clearDomains(cut: (x: number, z: number, r: number) => void): void {
  const { rim, trail, edge } = DOMAIN_GAP;
  for (const d of DOMAINS) {
    if (d.whole) cut(d.x, d.z, d.r - rim);
    else
      for (const p of d.held)
        for (const u of [0, 0.25, 0.5, 0.75, 1]) cut(p.x + (d.x - p.x) * u, p.z + (d.z - p.z) * u, trail);
    const [dx, dz] = quarterTurn(0, 1, gateOf(d));
    for (let m = d.r - rim; m < d.r + ROAD; m += 2) {
      const [x, z] = [d.x + dx * m, d.z + dz * m];
      // the woods at the map's edge stay shut
      if (Math.max(Math.abs(x), Math.abs(z)) + trail + edge < HALF) cut(x, z, trail);
    }
  }
}
