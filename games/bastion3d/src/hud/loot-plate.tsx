// Ground loot plate (ARPG / Legend-of-Mir style): equipment icon, quality crest, glowing title and rarity tag.
import type { JSX } from 'preact';
import { type Gear, gearTitle } from '../gear.ts';
import { carriedIcon } from './icons/carried.ts';
import { Icon } from './icons/icon.tsx';

function plateCrest(g: Gear): string {
  if (g.set) return '◆';
  if (g.q >= 4) return '★';
  if (g.q >= 3) return '✦';
  return '';
}

function plateTag(g: Gear): string {
  if (g.set) return '套装';
  if (g.q >= 4) return '传奇';
  if (g.q >= 3) return '史诗';
  return '';
}

/** Contents of one floating ground loot nameplate (rendered only when a pooled slot switches to a new drop). */
export function LootPlate({ gear }: { gear: Gear }): JSX.Element {
  const crest = plateCrest(gear);
  const tag = plateTag(gear);
  return (
    <>
      <span class="lp-ic">
        <Icon {...carriedIcon(gear)} />
      </span>
      {crest && <span class="lp-crest">{crest}</span>}
      <span class="lp-name">{gearTitle(gear)}</span>
      {tag && <span class="lp-tag">{tag}</span>}
    </>
  );
}
