// Icon glyph data: a 26×26 stroked path, an optional tinted fill under it and an optional palette colour.

/** Palette variables (style/base.css) a glyph may be drawn in instead of its context's colour. */
type Paint =
  | 'gold'
  | 'ember'
  | 'blood'
  | 'hp-high'
  | 'bone'
  | 'q2'
  | 'wood'
  | 'k-unit'
  | 'xp'
  | 'q3'
  | 'trim'
  | 'frost';

/** d: stroked path; f: tinted fill drawn under it; dash: a dashed stroke; c: its own colour. */
export interface Glyph {
  d: string;
  f?: string;
  dash?: string;
  c?: Paint;
}

/** A circle (or ellipse) as path data. */
export const o = (cx: number, cy: number, r: number, ry = r): string =>
  `M${cx - r} ${cy} a${r} ${ry} 0 1 0 ${2 * r} 0 a${r} ${ry} 0 1 0 ${-2 * r} 0`;

/** Shapes several glyphs share. */
export const HEART = 'M13 22 L5 14 Q2 10 5 7 Q9 4 13 9 Q17 4 21 7 Q24 10 21 14 Z';
export const BOW = 'M6 3 Q18 13 6 23 M6 3 V23';
export const BOW_FILL = 'M6 3 Q18 13 6 23 Z';
export const BOOT = 'M8 3 H14 V15 L21 18 V22 H6 V17 Z';
export const CLOAK = 'M9 3 H17 L18 7 Q21 14 22 22 Q17 20 13 22 Q9 20 4 22 Q5 14 8 7 Z';
export const SHIELD = 'M5 4 H21 V13 Q21 19 13 23 Q5 19 5 13 Z';
/** A talent's "stronger" chevron, top right. */
export const AMP = ' M19 6 L22 2.5 L25 6';
