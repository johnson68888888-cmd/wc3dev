// Ground loot plate (ARPG / Legend-of-Mir style): clickable equipment nameplate with icon, quality crest, rarity tag,
// and hover comparison tooltip (no proximity auto-pickup).
import type { JSX } from 'preact';
import { type Gear, gearTitle } from '../gear/gear.ts';
import { carryCheck } from '../gear/pickup.ts';
import { G } from '../sim/game-state.ts';
import type { DropId } from '../sim/ids.ts';
import { reasonText } from '../sim/reason.ts';
import { compareTarget, gearTip } from './gear-text.ts';
import { pickupDrop } from './hero-actions.ts';
import { carriedIcon } from './icons/carried.ts';
import { Icon } from './icons/icon.tsx';
import { hideTip, tipHandlers } from './tooltip.tsx';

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

/**
 * Contents of one clickable floating ground loot nameplate (rendered only when a pooled slot switches to a new drop).
 */
export function LootPlate({ gear, dropId }: { gear: Gear; dropId: DropId }): JSX.Element {
  const crest = plateCrest(gear);
  const tag = plateTag(gear);
  const tip = tipHandlers(() => {
    const block = reasonText(carryCheck(gear));
    return { item: gearTip(gear, compareTarget(gear, G.hero.items), block || '点击拾取') };
  });
  const onPick = (e: MouseEvent): void => {
    e.stopPropagation();
    hideTip();
    pickupDrop(dropId);
  };
  return (
    <button
      type="button"
      class="lp-hit"
      onClick={onPick}
      onContextMenu={(e) => {
        e.preventDefault();
        onPick(e);
      }}
      {...tip}
    >
      <span class="lp-ic">
        <Icon {...carriedIcon(gear)} />
      </span>
      {crest && <span class="lp-crest">{crest}</span>}
      <span class="lp-name">{gearTitle(gear)}</span>
      {tag && <span class="lp-tag">{tag}</span>}
    </button>
  );
}
