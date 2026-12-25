// Every icon name built from the data tables renders an svg with painted WebP atlas artwork or drawn vector paths.

import type { VNode } from 'preact';
import { describe, expect, it } from 'vitest';
import { GEAR_KEYS } from '../../data/affixes.ts';
import { ARCANE_KEY } from '../../data/arcane-wild.ts';
import { BDEF } from '../../data/buildings.ts';
import { COURT_KEY } from '../../data/court-wild.ts';
import { ARMOR_TYPES, ATTACK_TYPES } from '../../data/damage.ts';
import { JEWEL_KEYS } from '../../data/forge.ts';
import { DWARVES, WILDLIFE } from '../../data/frontier.ts';
import { HEROES } from '../../data/hero.ts';
import { SHOP_ORDER } from '../../data/items.ts';
import { LEGEND_KEYS } from '../../data/legend.ts';
import { STAG } from '../../data/lords.ts';
import { MECH_STATUS } from '../../data/mech-status.ts';
import { PORTRAITS } from '../../data/portraits.ts';
import { HORDE_PORTRAITS } from '../../data/portraits-horde.ts';
import { SET_KEYS } from '../../data/sets.ts';
import { SKILL_KEYS } from '../../data/skills.ts';
import { SKY_KEY } from '../../data/sky-wild.ts';
import { STATUS, STATUS_KEYS } from '../../data/status.ts';
import { UDEF } from '../../data/units.ts';
import { artOf } from './art.ts';
import { FOE_ICON } from './foes.ts';
import { Icon, type IconName, type IconProps } from './icon.tsx';
import { STAT_ICON } from './stats.ts';
import { WORLD_ICON } from './world.ts';

/** Every icon name, built from the data keys (plus enemy portraits, orders and actions). */
function allNames(): IconName[] {
  const heroes = Object.values(HEROES);
  const names: string[] = [
    ...Object.keys(BDEF),
    ...Object.keys(UDEF),
    ...Object.keys(WORLD_ICON),
    ...Object.keys(FOE_ICON).map((k) => `foe:${k}`),
    ...SHOP_ORDER,
    ...SKILL_KEYS,
    ...GEAR_KEYS.map((k) => `gear:${k}`),
    ...LEGEND_KEYS.map((k) => `leg:${k}`),
    ...SET_KEYS.flatMap((k) => [0, 1, 2].map((i) => `set:${k}:${i}`)),
    ...JEWEL_KEYS.map((k) => `mat:${k}`),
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

/** Expands function components (Fragment, Paths, Mark, AtlasTile) down to element vnodes. */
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

/** A tile on the same sheet as the models that are not on the rangers' sheet. */
const SHEET_OF: Partial<Record<string, string>> = {
  ...{ caldera: 'caldera', colossus: 'caldera', [STAG]: STAG, witch: 'totem', mortar: 'totem' },
  ...Object.fromEntries(
    [
      'woodland-pikeman',
      'net-hunter',
      'ivory-priestess',
      'tomb-oak',
      'tusk-boar',
      'web-spider',
      'iron-stag-beetle',
    ].map((k) => [k, 'net-hunter']),
  ),
  ...Object.fromEntries(DWARVES.map((h) => [h, 'hammer-guard'])),
  ...Object.fromEntries(Object.values(ARCANE_KEY).map((k) => [k, 'flame-adept'])),
  ...Object.fromEntries(Object.values(SKY_KEY).map((k) => [k, 'steel-guard'])),
  ...Object.fromEntries(Object.values(COURT_KEY).map((k) => [k, 'tide-priest'])),
};

it('maps every live model to its own static bust in both portrait sheets', () => {
  // the horde's hosts have a picture of their own, the fiends a tile checked with every guard's
  const models = Object.keys(PORTRAITS).filter((k) => !Object.hasOwn(HORDE_PORTRAITS, k));
  const tiles = models.map((model) =>
    artOf(model === STAG || Object.hasOwn(UDEF, model) || Object.hasOwn(WILDLIFE, model) ? model : `foe:${model}`),
  );
  for (const res of ['sheet', 'hd'] as const) {
    const base = artOf('ranger')?.[res];
    const siege = artOf('totem')?.[res];
    expect(base).toBeTruthy();
    expect(siege).toBeTruthy();
    expect(siege).not.toBe(base);
    models.forEach((model, i) => {
      expect(tiles[i]?.[res]).toBe(
        artOf(SHEET_OF[model] ?? (Object.hasOwn(WILDLIFE, model) ? 'hammer-guard' : 'ranger'))?.[res],
      );
    });
    expect(new Set(tiles.map((t) => `${t?.[res]}/${t?.row}/${t?.col}`)).size).toBe(tiles.length);
  }
});

it('each atlas building owns a unique portrait in both atlas resolutions', () => {
  for (const name of Object.keys(BDEF)) {
    const tile = artOf(name);
    expect(tile).toBeDefined();
    for (const resolution of ['sheet', 'hd'] as const) {
      const owners = allNames().filter((other) => {
        const t = artOf(other);
        return t && t[resolution] === tile?.[resolution] && t.row === tile.row && t.col === tile.col;
      });
      expect(owners).toEqual([name]);
    }
  }
});

it('each skill, talent, shop item and weapon has a dedicated tile at either density', () => {
  const names = allNames();
  const targets = names.filter(
    (n) =>
      [...SKILL_KEYS, ...SHOP_ORDER, 'blademaster', 'art:blademaster'].includes(n) || /^(talent|leg|gear):/.test(n),
  );
  for (const name of targets) {
    const tile = artOf(name);
    expect(tile, name).toBeDefined();
    for (const res of ['sheet', 'hd'] as const) {
      expect(
        names.filter((n) => {
          const t = artOf(n);
          return t && t[res] === tile?.[res] && t.col === tile.col && t.row === tile.row;
        }),
        name,
      ).toEqual([name]);
    }
  }
});

describe('icons', () => {
  it('every data key draws a non-empty svg (painted atlas image or vector path)', () => {
    const names = allNames();
    expect(names.length).toBeGreaterThan(100);
    const bad = names.filter((name) => {
      const els = render({ name });
      const paths = els.filter((e) => e.type === 'path').map((e) => (e.props as { d?: unknown }).d);
      const imgs = els.filter((e) => e.type === 'image').map((e) => (e.props as { href?: unknown }).href);
      const hasPaths = paths.length > 0 && paths.every((d) => typeof d === 'string' && d.length > 0);
      const hasImg = imgs.length > 0 && imgs.every((h) => typeof h === 'string' && h.length > 0);
      return els[0]?.type !== 'svg' || (!hasPaths && !hasImg);
    });
    expect(bad).toEqual([]);
  });

  it('portraits, items, stones, statuses, combat types and skills all ship painterly artwork', () => {
    const painted: IconName[] = [
      ...Object.keys(UDEF),
      ...Object.keys(BDEF),
      ...Object.keys(FOE_ICON).map((k) => `foe:${k}`),
      ...SHOP_ORDER,
      ...GEAR_KEYS.map((k) => `gear:${k}`),
      ...LEGEND_KEYS.map((k) => `leg:${k}`),
      ...SET_KEYS.flatMap((k) => [0, 1, 2].map((i) => `set:${k}:${i}`)),
      ...JEWEL_KEYS.map((k) => `mat:${k}`),
      ...ATTACK_TYPES.map((k) => `atk:${k}`),
      ...ARMOR_TYPES.map((k) => `arm:${k}`),
      ...SKILL_KEYS,
      ...STATUS_KEYS.filter((k) => !Object.hasOwn(MECH_STATUS, k)).map((k) => STATUS[k].icon),
      'art:watcher',
      'art:iron',
      'art:blademaster',
      'art:lichking',
      'special:blade',
      'special:box',
    ] as IconName[];
    expect(painted.filter((k) => !artOf(k))).toEqual([]);
  });

  it('frames, marks and badge render', () => {
    const els = render({ name: 'gear:bow', frame: 4, tl: 'mat:ruby', tr: 'socket', badge: '+2' });
    expect(els.filter((e) => e.type === 'svg').length).toBeGreaterThanOrEqual(3);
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

it('dawn protection has independent artwork at both densities', () => {
  const ward = artOf(STATUS.ward.icon);
  for (const key of ['sheet', 'hd'] as const) {
    expect(ward?.[key]).toBeTruthy();
    expect(ward?.[key]).not.toBe(artOf(STATUS.bulwark.icon)?.[key]);
    expect(ward?.[key]).not.toBe(artOf('leg:dawnplate')?.[key]);
  }
});
