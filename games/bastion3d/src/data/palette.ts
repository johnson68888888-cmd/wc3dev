// Colour-vision palettes: the gameplay-critical colours (friend / enemy, good / bad, item grades) per mode.
/** off = the default look; redgreen = deuteranopia / protanopia (no red-green cue); blueyellow = tritanopia. */
import { t } from '../i18n/t.ts';

export const PALETTE_MODES = [
  { key: 'off', name: t`关闭` },
  { key: 'redgreen', name: t`红绿色盲` },
  { key: 'blueyellow', name: t`蓝黄色盲` },
] as const satisfies readonly { key: string; name: string }[];
export type PaletteKey = (typeof PALETTE_MODES)[number]['key'];

/** friend / enemy / boss / dormant / alert: minimap dots and rings; hp*: HUD hp bars (high → low); bar*: world hp bar
 *  ends; placeOk / placeBad: placement preview glow (times PLACE_VIEW gains); bad: HUD danger text (--blood);
 *  q1..q4 + qSet: item grade names (data/quality.ts order, set drops). */
export interface PaletteDef {
  ally: string;
  friend: string;
  enemy: string;
  boss: string;
  dormant: string;
  alert: string;
  placeOk: string;
  placeBad: string;
  hpHigh: string;
  hpMid: string;
  hpLow: string;
  barHigh: string;
  barLow: string;
  bad: string;
  q1: string;
  q2: string;
  q3: string;
  q4: string;
  qSet: string;
}
export type PaletteRole = keyof PaletteDef;

export const PALETTES = {
  off: {
    friend: '#7dff6a',
    ally: '#69ceff',
    enemy: '#ff4a3a',
    boss: '#ff2a10',
    dormant: 'rgba(160,40,30,0.8)',
    alert: '#ff3030',
    placeOk: '#33ff44',
    placeBad: '#ff2415',
    hpHigh: '#58c255',
    hpMid: '#e0a83a',
    hpLow: '#e2452a',
    barHigh: '#40d933',
    barLow: '#e6260d',
    bad: '#ff5a4a',
    q1: '#4fdc5a',
    q2: '#4f8cff',
    q3: '#b54dff',
    q4: '#ff9d26',
    qSet: '#8cff4d',
  },
  redgreen: {
    friend: '#4da3ff',
    ally: '#90ffe4',
    enemy: '#ffc20a',
    boss: '#ff8c00',
    dormant: 'rgba(170,125,0,0.8)',
    alert: '#ffc20a',
    placeOk: '#3b9bff',
    placeBad: '#ffb000',
    hpHigh: '#4da3ff',
    hpMid: '#d9d9d9',
    hpLow: '#ffb000',
    barHigh: '#3b9bff',
    barLow: '#ffb000',
    bad: '#ffb000',
    q1: '#f2f2f2',
    q2: '#3b82ff',
    q3: '#ff6ec7',
    q4: '#ffb000',
    qSet: '#d02a6e',
  },
  blueyellow: {
    friend: '#56e2d4',
    ally: '#bab6ff',
    enemy: '#ff3b6b',
    boss: '#ff0044',
    dormant: 'rgba(170,30,70,0.8)',
    alert: '#ff3b6b',
    placeOk: '#56e2d4',
    placeBad: '#ff3b6b',
    hpHigh: '#56e2d4',
    hpMid: '#e8e8e8',
    hpLow: '#ff3b6b',
    barHigh: '#33e0d0',
    barLow: '#ff2a60',
    bad: '#ff5a7a',
    q1: '#8affc1',
    q2: '#ffffff',
    q3: '#ff5ad2',
    q4: '#ff6a2a',
    qSet: '#c8ff3a',
  },
} as const satisfies Record<PaletteKey, PaletteDef>;

/** Roles shown as CSS variables on :root (palette.ts applyPalette), with the variable each one drives. */
export const PALETTE_VARS = {
  hpHigh: '--hp-high',
  hpMid: '--hp-mid',
  hpLow: '--hp-low',
  bad: '--blood',
  q1: '--q1',
  q2: '--q2',
  q3: '--q3',
  q4: '--q4',
  qSet: '--q-set',
  alert: '--alert',
} as const satisfies Partial<Record<PaletteRole, string>>;

/** Pairs that must stay apart in every mode, with the least colour distance (palette.test.ts) each needs. */
export const PALETTE_PAIRS = [
  ['friend', 'enemy', 120],
  ['hpHigh', 'hpLow', 120],
  ['barHigh', 'barLow', 120],
  ['hpMid', 'hpLow', 40],
  ['placeOk', 'placeBad', 120],
] as const satisfies readonly (readonly [PaletteRole, PaletteRole, number])[];
