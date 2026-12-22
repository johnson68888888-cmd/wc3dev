// Player command pages. BUILD_ORDER remains the complete construction catalogue for planners and AI.

import { BUILD_ORDER } from './buildings.ts';

export type BuildChoice = (typeof BUILD_ORDER)[number];
export const BUILD_GROUPS = {
  经济: ['house', 'saw', 'well', 'dock', 'warehouse'],
  军事: ['barracks', 'altar', 'mercenaryCamp'],
  防御: ['wall', 'swall', 'tower', 'ballista', 'catapult', 'lookout', 'frost', 'gate'],
  辅助: ['shop', 'brazier', 'oil'],
  奇迹: ['lordAltar'],
} as const satisfies Record<string, readonly BuildChoice[]>;
/** The player's own tab of favourite buildings (an id shown through tr, like the group names). */
export const FAVORITES_TAB = '常用';
export type BuildTab = keyof typeof BUILD_GROUPS | typeof FAVORITES_TAB;
export const BUILD_TABS: readonly BuildTab[] = [
  ...(Object.keys(BUILD_GROUPS) as (keyof typeof BUILD_GROUPS)[]).filter((k) => BUILD_GROUPS[k].length > 0),
  FAVORITES_TAB,
];
export const BUILD_LIMIT = 15;
export const DEFAULT_FAVORITES = [...BUILD_ORDER.slice(0, 10), 'frost', 'gate'] as const;

/** Next or previous build category tab, wrapping around BUILD_TABS. */
export function nextBuildTab(cur: BuildTab, dir: -1 | 1): BuildTab {
  const i = BUILD_TABS.indexOf(cur);
  return BUILD_TABS[(i + dir + BUILD_TABS.length) % BUILD_TABS.length];
}

export function validFavorites(value: unknown): value is readonly BuildChoice[] {
  return (
    Array.isArray(value) &&
    value.length <= BUILD_LIMIT &&
    new Set(value).size === value.length &&
    value.every((k) => BUILD_ORDER.includes(k))
  );
}
