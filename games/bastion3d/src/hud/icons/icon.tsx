// HUD icon: renders painterly WebP sprite-atlas artwork when available, else vector glyph paths, with optional quality
// or kind frame, corner marks (jewel) and text badge.

import type { JSX } from 'preact';
import type { MatKey } from '../../data/forge.ts';
import { QUALITY } from '../../data/quality.ts';
import type { SetKey } from '../../data/sets.ts';
import { hiDpi } from '../ui-zoom.ts';
import { type ArtTile, artOf } from './art.ts';
import { CONTROL_ICON } from './controls.ts';
import { FOE_ICON } from './foes.ts';
import type { Glyph } from './glyph.ts';
import { GEAR_ICON, ITEM_ICON } from './items.ts';
import { ART_ICON, LEGEND_ICON, SET_ICON, SPECIAL_ICON } from './loot.ts';
import { SKILL_ICON, TALENT_ICON } from './skills.ts';
import { ARMOR_ICON, ATK_ICON, STAT_ICON } from './stats.ts';
import { STATUS_ICON } from './status.ts';
import { WORLD_ICON } from './world.ts';

const FLAT = { ...WORLD_ICON, ...ITEM_ICON, ...SKILL_ICON };
/** Tables whose names carry a group prefix (keys clash across groups: the legend cloak, the stone iron). */
const GROUP = {
  control: CONTROL_ICON,
  gear: GEAR_ICON,
  leg: LEGEND_ICON,
  talent: TALENT_ICON,
  art: ART_ICON,
  special: SPECIAL_ICON,
  status: STATUS_ICON,
  atk: ATK_ICON,
  arm: ARMOR_ICON,
  stat: STAT_ICON,
  foe: FOE_ICON,
} as const;
type Group = keyof typeof GROUP;

/** Buildings, units, shop items, skills, orders and actions by key; other groups as `group:key`; set pieces as
 *  `set:<set>:<piece>`. */
export type IconName =
  | `mat:${MatKey}`
  | `study:${string}`
  | 'house2'
  | 'catapult2'
  | 'cc2'
  | 'cc3'
  | keyof typeof FLAT
  | { [G in Group]: `${G}:${keyof (typeof GROUP)[G] & string}` }[Group]
  | { [S in SetKey]: `set:${S}:${0 | 1 | 2}` }[SetKey];

/** The fallback vector glyph of an icon name. */
function glyphOf(name: IconName): Glyph {
  const [g, k, i] = name.split(':');
  if (name === 'house2') return FLAT.house;
  if (name === 'catapult2') return FLAT.catapult;
  if (name === 'cc2' || name === 'cc3') return FLAT.cc;
  if (k === undefined) return FLAT[name as keyof typeof FLAT];
  if (g === 'study') return FLAT.sword;
  if (g === 'mat') return STAT_ICON.mats;
  if (g === 'set') return SET_ICON[k as SetKey][Number(i)];
  return (GROUP[g as Group] as Readonly<Record<string, Glyph>>)[k];
}

type QualityKey = (typeof QUALITY)[number]['key'];
const QUALITY_FRAME = {
  white: 'bone-dim',
  green: 'q1',
  blue: 'q2',
  purple: 'q3',
  orange: 'q4',
} as const satisfies Record<QualityKey, string>;
const KIND_FRAME = {
  set: 'q-set',
  skill: 'xp',
  building: 'gold',
  unit: 'k-unit',
  enemy: 'blood',
} as const;
/** A frame: an item quality (QUALITY index) or a kind. */
type Frame = number | keyof typeof KIND_FRAME;
const frameVar = (f: Frame): string =>
  `var(--${typeof f === 'number' ? QUALITY_FRAME[QUALITY[f].key] : KIND_FRAME[f]})`;

export interface IconProps {
  name: IconName;
  frame?: Frame;
  /** top-left mark */
  tl?: IconName;
  /** top-right mark (a socket's stone) */
  tr?: IconName;
  /** bottom-right text (an upgrade level) */
  badge?: string;
}

const paint = (g: Glyph): { color: string } | undefined => (g.c ? { color: `var(--${g.c})` } : undefined);

/** Clipped nested SVG drawing one square cell from a painterly WebP sprite atlas. */
function AtlasTile({ t, inset = 0 }: { t: ArtTile; inset?: number }): JSX.Element {
  const size = 26 - inset * 2;
  return (
    <svg class="art" aria-hidden="true" x={inset} y={inset} width={size} height={size} viewBox={t.viewBox}>
      <image
        href={hiDpi.value ? t.hd : t.sheet}
        x={-t.col * 26}
        y={-t.row * 26}
        width={t.cols * 26}
        height={t.rows * 26}
      />
    </svg>
  );
}

function Paths({ g }: { g: Glyph }): JSX.Element {
  return (
    <>
      {g.f && <path class="f" d={g.f} />}
      <path d={g.d} />
      {g.dash && <path d={g.dash} stroke-dasharray="2.5 2.5" />}
    </>
  );
}

/** A small glyph or artwork on a dark disc in a corner of a framed icon. */
function Mark({ name, x }: { name: IconName; x: number }): JSX.Element {
  const g = glyphOf(name);
  const art = artOf(name);
  return (
    <svg class="mark" aria-hidden="true" x={x} y={-3} width={12} height={12} viewBox="-3 -3 32 32" style={paint(g)}>
      <circle cx="13" cy="13" r="15" />
      {art ? <AtlasTile t={art} inset={1} /> : <Paths g={g} />}
    </svg>
  );
}

export function Icon({ name, frame, tl, tr, badge }: IconProps): JSX.Element {
  const g = glyphOf(name);
  const art = artOf(name);
  const framed = frame !== undefined;
  return (
    <svg
      class={art ? 'ic painted' : 'ic'}
      viewBox={framed ? '-3 -3 32 32' : '0 0 26 26'}
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      style={paint(g)}
    >
      {framed && <rect class="fr" x="-2" y="-2" width="30" height="30" rx="3" style={{ stroke: frameVar(frame) }} />}
      {art ? <AtlasTile t={art} inset={framed ? -0.5 : 0} /> : <Paths g={g} />}
      {tl && <Mark name={tl} x={-3} />}
      {tr && <Mark name={tr} x={17} />}
      {badge && (
        <text class="bd" x="28" y="28">
          {badge}
        </text>
      )}
    </svg>
  );
}
