// Hover tip of a neutral landmark in the world: its name on this map, whose it is and what holding it brings. Pure
// text.
import { frontierSite } from '../data/frontier.ts';
import type { MapLayer } from '../data/map-layer.ts';
import { SITE_BONUS } from '../data/site-bonus.ts';
import { t } from '../i18n/t.ts';
import type { RichTip } from './state.ts';

export function siteHoverText(name: string, site: MapLayer['sites'][number], held: boolean): RichTip {
  const type = frontierSite(site);
  const bonus = type ? SITE_BONUS[type] : '';
  const state = site.kind === 'cache' ? (held ? t`已打开` : t`尚未打开`) : held ? t`我方占领` : t`尚未占领`;
  return { title: name, lines: bonus ? [state, bonus] : [state] };
}
