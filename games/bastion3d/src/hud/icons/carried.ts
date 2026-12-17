// What a carried item's icon shows: the glyph of what it is, the quality (or set) frame, curse and socket marks and
// the upgrade badge, a shop item stack's count; the hero kind's artifact icon.

import type { HeroKind } from '../../data/hero.ts';
import type { Gear } from '../../gear/gear.ts';
import { type Carried, stackOf } from '../../heroes/hero.ts';
import { codexId } from '../../meta/codex.ts';
import { G } from '../../sim/game-state.ts';
import type { IconName, IconProps } from './icon.tsx';
import { ART_ICON, type ArtHero } from './loot.ts';

/** The icon of a hero kind's artifact (null: the kind has none). */
export const artIcon = (k: HeroKind): IconName | null => (k in ART_ICON ? `art:${k as ArtHero}` : null);

/** Named gear (codex.ts) draws its own glyph, the rest its base's. */
function gearGlyph(g: Gear): IconName {
  const id = codexId(g);
  if (id.startsWith('leg:') || id.startsWith('set:')) return id as IconName;
  if (id === 'blade' || id === 'box') return `special:${id}`;
  return (id && artIcon(G.hero.kind)) || `gear:${g.base}`;
}

/** n: how many of a shop item the slot holds (stackable items show it). A gear's upgrade shows on its slot
 *  (hero-panel.tsx .upl), clear of the item level. */
export function carriedIcon(it: Carried, n = 0): IconProps {
  if (typeof it === 'string') return { name: it, badge: n > 0 && stackOf(it) > 1 ? `${n}` : undefined };
  return {
    name: it.shop ?? gearGlyph(it),
    frame: it.set ? 'set' : it.q,
    tl: it.curse && `curse:${it.curse}`,
    tr: it.holes?.length
      ? it.holes.find(Boolean)
        ? (`mat:${it.holes.find(Boolean)}` as IconName)
        : 'socket'
      : undefined,
  };
}
