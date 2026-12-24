// Resolves what neutral things a map holds: the domains first, each power as a whole, then the common landmarks and the
// gates scattered over the rest.

import { outpostName } from '../data/frontier.ts';
import { MAP_SIZES } from '../data/map.ts';
import { type MapLayer, RIM } from '../data/map-layer.ts';
import { t } from '../i18n/t.ts';
import { DOMAINS, domainRounds, drawBorders } from '../world/domain-ground.ts';
import { HALF, N } from '../world/grid.ts';
import type { Clearing } from './clearing.ts';
import { enlistHalls, type Field, fillDomains } from './domain-fill.ts';
import { hallCamps } from './hall-sites.ts';
import type { Spot } from './layer-gen.ts';
import { siteRadius } from './site-ground.ts';

type Site = MapLayer['sites'][number];
export const openLayer: MapLayer = { sites: [], camps: [], zones: [], features: [], triggers: [] };

/** The gate first: the others are drawn. */
function commonSites(have: readonly Site[]): Omit<Site, 'at'>[] {
  const all: Omit<Site, 'at'>[] = [{ id: 'field-gate', kind: 'beacon', appearance: 'gate', name: outpostName('gate') }];
  for (const kind of RIM.kinds) all.push({ id: `field-${kind}`, kind, ...(kind === 'cache' ? RIM.cache : {}) });
  all.push(
    { id: 'field-fire', kind: 'shrine', appearance: 'campfire', name: t`营火` },
    { id: 'field-wreck', kind: 'cache', appearance: 'wreck', name: t`沉船`, ...RIM.cache },
  );
  return all.filter((s) => !have.some((d) => (d.appearance ?? d.kind) === (s.appearance ?? s.kind)));
}
function scatter(pick: Clearing, out: Field): void {
  const pool = commonSites(out.sites);
  const count = N === MAP_SIZES.vast ? pool.length : N >= MAP_SIZES.large ? 4 : 2;
  const put = (s: Omit<Site, 'at'>, p: Spot): void => {
    out.spots.push(p);
    out.sites.push({ ...s, at: [p.x / HALF, p.z / HALF] });
  };
  for (let j = 0; j < count && pool.length; j++) {
    const [s] = pool.splice(j ? Math.floor(pick.draw() * pool.length) : 0, 1);
    const r = siteRadius(s);
    const p = pick.find(r, 24);
    if (!p) continue;
    if (s.appearance === 'gate') {
      const exit = pick.find(r, 24, p);
      if (!exit) continue;
      put({ ...s, id: 'field-return' }, exit);
    }
    put(s, p);
  }
}

export function populate(doc: MapLayer, spots: Spot[], beds: Spot[], pick: Clearing): MapLayer {
  pick.reserve(doc, spots, beds);
  const out: Field = { sites: [...doc.sites], spots, camps: [...doc.camps], beds };
  fillDomains(pick, out);
  drawBorders();
  for (const { x, z, r } of DOMAINS.flatMap(domainRounds)) pick.taken.push({ x, z, pad: r });
  // On a compact free-build terrain the outer site is drawn after founding.
  if (doc !== openLayer || N >= MAP_SIZES.large) scatter(pick, out);
  const first = out.camps.length;
  const halls = hallCamps(out.sites, spots);
  beds.push(...halls.map((c) => c.spot));
  out.camps.push(...halls.map((c) => c.camp));
  enlistHalls(first, out.camps);
  return { ...doc, sites: out.sites, camps: out.camps };
}
