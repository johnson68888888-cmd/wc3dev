// Command card button shape, shared by the page builders (card-pages.ts, hero-card.ts) and the card view.
import type { Cost } from '../data/buildings.ts';
import type { SkillKey } from '../data/skills.ts';
import type { IconName } from './icons/icon.tsx';
import type { ItemTip, RichTip } from './state.ts';

/** One command card button. */
export type CardCmd = {
  /** data-act, for tests and styles */
  act: string;
  icon: IconName;
  name: string;
  /** hotkey label ('' when none) */
  key: string;
  tip?: string;
  detail?: Pick<RichTip, 'sub' | 'lines' | 'rows' | 'foot'>;
  rank?: { level: number; max: number };
  unlock?: number;
  upgrade?: SkillKey;
  queued?: number;
  liveTip?: () => RichTip;
  /** an item's structured tip, shown instead of name and tip */
  item?: ItemTip;
  run: () => void;
  cost?: Cost;
  /** the cost is more than the treasury holds (shown red) */
  poor?: boolean;
  /** a tech requirement is missing: red line in the tip, button disabled */
  need?: string;
  disabled?: boolean;
  /** why a disabled button can't be used, when the player only waits or needs mana: shown as its own look */
  state?: 'cd' | 'mana' | 'locked' | 'poor';
  /** progress or cooldown still to run, and its full length (seconds); shown as a sweep over the button */
  sweep?: { left: number; total: number };
  /** lit: the order being aimed, the building being placed */
  on?: boolean;
  /** right click (works while disabled): a skill's autocast toggle */
  alt?: () => void;
  /** autocast on: a ring around the button (undefined: the command has no autocast) */
  auto?: boolean;
  /** extra data-* attributes */
  data?: Record<`data-${string}`, string>;
};
export type CardPage = readonly (CardCmd | { tier: number } | null)[];

/** Columns of the card grid (style/card.css). */
const CARD_COLS = 4;
/** Base card: 4 × 4, so the bottom-right slot and the card height stay put across pages. */
export const CARD_SLOTS = 16;
/** Slots for a page of `cmds` commands plus the bottom-right one: at least 4 × 4, more rows when needed. */
export function cardSlots(cmds: number): number {
  return Math.max(CARD_SLOTS, Math.ceil((cmds + 1) / CARD_COLS) * CARD_COLS);
}

/** Packs `top` buttons into complete rows of CARD_COLS (omitted when empty), followed by compacted `util` buttons. */
export function packCard(
  top: readonly (CardCmd | null | false)[],
  util: readonly (CardCmd | null | false)[],
): (CardCmd | null)[] {
  const out: (CardCmd | null)[] = top.map((c) => c || null);
  // Both lodges and both giants leave just two slots for repair and demolition.
  if (out.length <= CARD_SLOTS - CARD_COLS) while (out.length % CARD_COLS) out.push(null);
  for (const c of util) if (c) out.push(c);
  return out;
}
