// Hover tip of a neutral landmark in the world: its name on this map, whose it is and what holding it brings. Text
// only.
import { boonText } from '../data/domain-boon.ts';
import { DOMAIN } from '../data/domains.ts';
import { frontierSite } from '../data/frontier.ts';
import type { MapLayer } from '../data/map-layer.ts';
import { SITE_BONUS } from '../data/site-bonus.ts';
import { t } from '../i18n/t.ts';
import { boonShare, domainLeft, domainWon } from '../scenario/domain-won.ts';
import { DOMAINS } from '../world/domain-ground.ts';
import type { RichTip } from './state.ts';

/** The domain a landmark stands in: what is still to do to win it whole, and what that brings. */
export function domainLines(site: number): string[] {
  const d = DOMAINS.find((o) => o.sites.includes(site));
  if (!d) return [];
  const { name } = DOMAIN[d.id];
  const boon = boonText(d.id, boonShare(d));
  if (domainWon(d)) return [t`已拿下整片${name}：${boon}`];
  const { packs, sites } = domainLeft(d);
  return [t`拿下整片${name}：${boon}`, t`还差 ${packs} 处守军、${sites} 座建筑`];
}

export function siteHoverText(
  name: string,
  site: MapLayer['sites'][number],
  held: boolean,
  land: readonly string[] = [],
): RichTip {
  const type = frontierSite(site);
  const bonus = type ? SITE_BONUS[type] : '';
  const state = site.kind === 'cache' ? (held ? t`已打开` : t`尚未打开`) : held ? t`我方占领` : t`尚未占领`;
  return { title: name, lines: [state, ...(bonus ? [bonus] : []), ...land] };
}
