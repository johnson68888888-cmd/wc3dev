// Colour-vision palettes: pairs stay apart in each mode (also as the matching dichromat sees them), the default
// palette is the CSS one, and the selectors follow the pref.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import {
  PALETTE_MODES,
  PALETTE_PAIRS,
  PALETTE_VARS,
  PALETTES,
  type PaletteKey,
  type PaletteRole,
} from './data/palette.ts';
import { QUALITY } from './data/quality.ts';
import { channelDistance, gradeColour, hexRgb, pal, paletteOf, SET_GRADE } from './palette.ts';
import { PREFS, setPref } from './prefs.ts';

const HEX = /^#[0-9a-f]{6}$/;
const QUALITY_ROLES = ['q1', 'q2', 'q3', 'q4', 'qSet'] as const satisfies readonly PaletteRole[];
/** Least gap between any two item grade colours, 0..255 per channel. */
const GRADE_APART = 40;

/** Dichromat simulation matrices (Machado et al. 2009, severity 1) on linear RGB. */
const SIM = {
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
} as const;
/** Which dichromacies each mode is built for. */
const SEEN_BY = { off: [], redgreen: ['protan', 'deutan'], blueyellow: ['tritan'] } as const satisfies Record<
  PaletteKey,
  readonly (keyof typeof SIM)[]
>;

const toLinear = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c: number): number => {
  const v = Math.min(1, Math.max(0, c));
  return v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
};
function simulate(hex: string, kind: keyof typeof SIM): string {
  const [r, g, b] = hexRgb(hex).map(toLinear) as [number, number, number];
  const m = SIM[kind];
  const out = [0, 3, 6].map((i) => toSrgb(m[i] * r + m[i + 1] * g + m[i + 2] * b));
  return `#${out
    .map((v) =>
      Math.round(v * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

test('every palette has every role as a hex colour (dormant dot aside)', () => {
  const roles = Object.keys(PALETTES.off).sort();
  for (const m of PALETTE_MODES) {
    expect(Object.keys(PALETTES[m.key]).sort()).toEqual(roles);
    for (const [role, c] of Object.entries(PALETTES[m.key])) if (role !== 'dormant') expect(c).toMatch(HEX);
  }
});

test('friend / enemy and good / bad pairs stay apart in every mode, plain and as a dichromat sees them', () => {
  for (const m of PALETTE_MODES) {
    const p = PALETTES[m.key];
    for (const [a, b, least] of PALETTE_PAIRS) {
      expect(channelDistance(p[a], p[b]), `${m.key} ${a}/${b}`).toBeGreaterThanOrEqual(least);
      for (const kind of SEEN_BY[m.key]) {
        const d = channelDistance(simulate(p[a], kind), simulate(p[b], kind));
        expect(d, `${m.key} ${a}/${b} as ${kind}`).toBeGreaterThanOrEqual(least / 2);
      }
    }
  }
});

/** The grade colours of a mode, as the given dichromat (or plain) sees them. */
const gradeSeen = (mode: PaletteKey, kind: keyof typeof SIM | undefined): string[] =>
  QUALITY_ROLES.map((r) => (kind ? simulate(PALETTES[mode][r], kind) : PALETTES[mode][r]));

/** Least channel gap between any two of `colours`. */
const leastGap = (colours: readonly string[]): number =>
  Math.min(...colours.flatMap((a, i) => colours.slice(i + 1).map((b) => channelDistance(a, b))));

test('item grade colours stay apart in every mode', () => {
  for (const m of PALETTE_MODES) {
    for (const kind of [undefined, ...SEEN_BY[m.key]]) {
      expect(leastGap(gradeSeen(m.key, kind)), `${m.key} ${kind ?? 'plain'}`).toBeGreaterThanOrEqual(GRADE_APART);
    }
  }
});

test('the default palette is the one style/base.css declares', () => {
  const css = readFileSync(new URL('./style/base.css', import.meta.url), 'utf8');
  for (const [role, v] of Object.entries(PALETTE_VARS)) {
    const m = css.match(new RegExp(`${v}:\\s*(#[0-9a-f]{6})`, 'i'));
    expect(m?.[1]?.toLowerCase(), v).toBe(PALETTES.off[role as keyof typeof PALETTE_VARS]);
  }
});

test('the selectors follow the mode and the pref, live', () => {
  expect(paletteOf('redgreen')).toBe(PALETTES.redgreen);
  const was = PREFS.palette;
  for (const m of PALETTE_MODES) {
    setPref('palette', m.key);
    expect(pal()).toBe(PALETTES[m.key]);
  }
  setPref('palette', was);
  expect(hexRgb('#ff8000')).toEqual([1, 128 / 255, 0]);
});

test('grade colours: default beams stay, other modes use the palette, white never changes', () => {
  for (const [q, def] of QUALITY.entries()) {
    expect(gradeColour('off', q, def.beam)).toBe(def.beam);
    if (q === 0) expect(gradeColour('redgreen', q, def.beam)).toBe(def.beam);
    else expect(gradeColour('redgreen', q, def.beam)).toEqual(hexRgb(PALETTES.redgreen[QUALITY_ROLES[q - 1] ?? 'q4']));
  }
  expect(gradeColour('blueyellow', SET_GRADE, [0, 0, 0])).toEqual(hexRgb(PALETTES.blueyellow.qSet));
});
