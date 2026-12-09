// Every icon name built from the data tables renders an svg with drawn paths.
import type { VNode } from 'preact';
import { describe, expect, it } from 'vitest';
import { GEAR_KEYS } from '../../data/affixes.ts';
import { BDEF } from '../../data/buildings.ts';
import { CURSE_KEYS } from '../../data/curses.ts';
import { ARMOR_TYPES, ATTACK_TYPES } from '../../data/damage.ts';
import { HEROES } from '../../data/hero.ts';
import { SHOP_ORDER } from '../../data/items.ts';
import { LEGEND_KEYS } from '../../data/legend.ts';
import { SET_KEYS } from '../../data/sets.ts';
import { SKILL_KEYS } from '../../data/skills.ts';
import { STATUS, STATUS_KEYS } from '../../data/status.ts';
import { STONE_KEYS } from '../../data/stones.ts';
import { UDEF } from '../../data/units.ts';
import { Icon, type IconName, type IconProps } from './icon.tsx';
import { STAT_ICON } from './stats.ts';
import { WORLD_ICON } from './world.ts';

/** Every icon name, built from the data keys (plus the orders and actions only the world table has). */
function allNames(): IconName[] {
  const heroes = Object.values(HEROES);
  const names: string[] = [
    ...Object.keys(BDEF),
    ...Object.keys(UDEF),
    ...Object.keys(WORLD_ICON),
    ...SHOP_ORDER,
    ...SKILL_KEYS,
    ...GEAR_KEYS.map((k) => `gear:${k}`),
    ...LEGEND_KEYS.map((k) => `leg:${k}`),
    ...SET_KEYS.flatMap((k) => [0, 1, 2].map((i) => `set:${k}:${i}`)),
    ...STONE_KEYS.map((k) => `stone:${k}`),
    ...CURSE_KEYS.map((k) => `curse:${k}`),
    ...heroes.flatMap((h) => h.talents.flatMap((t) => t.picks.map((p) => `talent:${p.name}`))),
    ...Object.entries(HEROES).flatMap(([k, h]) => ('artifact' in h ? [`art:${k}`] : [])),
    ...STATUS_KEYS.map((k) => STATUS[k].icon),
    ...ATTACK_TYPES.map((k) => `atk:${k}`),
    ...ARMOR_TYPES.map((k) => `arm:${k}`),
    ...Object.keys(STAT_ICON).map((k) => `stat:${k}`),
    'special:blade',
    'special:box',
  ];
  return [...new Set(names)] as IconName[];
}

/** Expands function components (Fragment, Paths, Mark) down to element vnodes. */
function expand(v: unknown, out: VNode[]): void {
  if (Array.isArray(v)) for (const c of v) expand(c, out);
  else if (v && typeof v === 'object' && 'type' in v) {
    const n = v as VNode<{ children?: unknown }>;
    if (typeof n.type === 'function') expand((n.type as (p: unknown) => unknown)(n.props), out);
    else {
      out.push(n);
      expand(n.props.children, out);
    }
  }
}

function render(p: IconProps): VNode[] {
  const out: VNode[] = [];
  expand(Icon(p), out);
  return out;
}

describe('icons', () => {
  it('every data key draws a non-empty svg', () => {
    const names = allNames();
    expect(names.length).toBeGreaterThan(90);
    const bad = names.filter((name) => {
      const els = render({ name });
      const paths = els.filter((e) => e.type === 'path').map((e) => (e.props as { d?: unknown }).d);
      return els[0]?.type !== 'svg' || !paths.length || paths.some((d) => typeof d !== 'string' || !d);
    });
    expect(bad).toEqual([]);
  });

  it('frames, marks and badge render', () => {
    const els = render({ name: 'gear:bow', frame: 4, tl: 'curse:thirst', tr: 'socket', badge: '+2' });
    expect(els.filter((e) => e.type === 'svg')).toHaveLength(3);
    expect(els.some((e) => e.type === 'rect')).toBe(true);
    expect(els.some((e) => e.type === 'text')).toBe(true);
  });

  it('kind frames building, unit and enemy use three distinct stroke vars', () => {
    const strokes = (['building', 'unit', 'enemy'] as const).map((frame) => {
      const rect = render({ name: 'cc', frame }).find((e) => e.type === 'rect');
      return (rect?.props as { style?: { stroke?: string } } | undefined)?.style?.stroke;
    });
    expect(strokes.every((s) => typeof s === 'string' && s.startsWith('var(--'))).toBe(true);
    expect(new Set(strokes).size).toBe(3);
  });
});
