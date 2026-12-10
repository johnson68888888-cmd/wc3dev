// Icon glyphs of hero skills and talents (talents by name, data/skills.ts).
import type { HEROES, HeroKind } from '../../data/hero.ts';
import type { SkillKey } from '../../data/skills.ts';
import { AMP, type Glyph, HEART, o, SHIELD } from './glyph.ts';

const FLARE = 'M13 3 Q19 10 17 16 Q16 22 13 22 Q10 22 9 17 Q8 13 11 10 Q11 14 13 15 Q15 10 13 3 Z';
const BULWARK = 'M5 5 H21 V13 Q21 19 13 23 Q5 19 5 13 Z';
const UNBOWED = 'M13 3 L21 6 V12 C21 17 17.5 20.5 13 23 C8.5 20.5 5 17 5 12 V6 Z';
const CLEAVE = 'M14 4 Q22 6 22 14 Q18 10 14 4 Z';

export const SKILL_ICON = {
  pierce: { d: 'M3 13 H21 M17 9 L21 13 L17 17 M7 9 V17 M12 9 V17' },
  flare: { d: FLARE, f: FLARE, c: 'ember' },
  aura: { d: `${o(13, 13, 3)} M13 2 V4 M13 22 V24 M2 13 H4 M22 13 H24`, dash: o(13, 13, 7.5), f: o(13, 13, 3) },
  instinct: { d: `M3 13 Q13 4 23 13 Q13 22 3 13 Z ${o(13, 13, 3)}`, f: o(13, 13, 3) },
  dawn: {
    d: 'M3 19 H23 M7 19 A6 6 0 0 1 19 19 M13 6 V9 M5.5 10.5 L7.5 12.5 M20.5 10.5 L18.5 12.5 M6 23 H20',
    f: 'M7 19 A6 6 0 0 1 19 19 Z',
  },
  stomp: {
    d: 'M4 20 H22 M9 20 V9 H17 V20 M7 9 H19 M3 15 L6 17 M23 15 L20 17 M2 21 L5 22 M24 21 L21 22',
    f: 'M9 20 V9 H17 V20 Z',
  },
  bulwark: { d: `${BULWARK} M9 9 H17 M9 13 H17 M9 17 H17`, f: BULWARK },
  mend: { d: 'M4 22 V12 L13 5 L22 12 V22 Z M13 11 V19 M9 15 H17', f: 'M4 22 V12 L13 5 L22 12 V22 Z' },
  cleave: { d: `M5 21 L17 9 ${CLEAVE} M7 6 Q12 4 15 6 M19 18 Q20 21 16 22`, f: CLEAVE },
  unbowed: { d: `${UNBOWED} M9 13 L12 16 L17 10`, f: UNBOWED },
  windwalk: { d: 'M3 9 Q11 5 20 9 M5 14 Q13 10 22 14 M4 19 Q12 15 19 19 M18 6 L22 9 L18 12', c: 'q2' },
  dash: { d: 'M3 21 L21 5 M14 5 H21 V12 M4 14 L11 7 M10 22 L19 13', c: 'ember' },
  critstrike: { d: 'M13 2 L15 10 L23 7 L17 13 L23 19 L15 16 L13 24 L11 16 L3 19 L9 13 L3 7 L11 10 Z', c: 'blood' },
  bloodlust: { d: `${HEART} M9 10 L17 18 M17 10 L9 18`, f: HEART, c: 'blood' },
  bladestorm: {
    d: `${o(13, 13, 8.5)} M13 2 Q22 7 18 13 Q22 19 13 24 Q4 19 8 13 Q4 7 13 2`,
    c: 'ember',
  },
  frostnova: {
    d: 'M13 2 V24 M2 13 H24 M5 5 L21 21 M21 5 L5 21 M10 5 L13 8 L16 5 M10 21 L13 18 L16 21',
    c: 'frost',
  },
  raiseghoul: {
    d: 'M3 22 H23 M8 22 V13 L6 8 M11 13 V6 M14 13 V5 M17 14 L20 9 M8 17 H17',
    c: 'frost',
  },
  frostmourne: {
    d: 'M4 22 L9 17 M6 14 L12 20 M10 16 L22 4 L20 9 L12 18 Z M14 10 L17 13',
    f: 'M10 16 L22 4 L20 9 L12 18 Z',
    c: 'frost',
  },
  deathaura: {
    d: `${o(13, 13, 9)} ${o(13, 13, 4.5)} M13 2 V5 M13 21 V24 M2 13 H5 M21 13 H24`,
    dash: o(13, 13, 6.8),
    c: 'frost',
  },
  frostwyrm: {
    d: 'M3 15 Q7 6 13 11 Q19 6 23 15 Q18 13 13 18 Q8 13 3 15 Z M11 7 L13 3 L15 7 M13 18 V23',
    f: 'M3 15 Q7 6 13 11 Q19 6 23 15 Q18 13 13 18 Q8 13 3 15 Z',
    c: 'frost',
  },
} as const satisfies Record<SkillKey, Glyph>;

/** Every talent name of every hero kind. */
export type TalentName = (typeof HEROES)[HeroKind]['talents'][number]['picks'][number]['name'];

const amp = (g: Glyph): Glyph => ({ ...g, d: g.d + AMP });
const HOURGLASS = 'M7 3 H19 M7 23 H19 M8 3 Q8 10 13 13 Q18 10 18 3 M8 23 Q8 16 13 13 Q18 16 18 23';
const HAMMER = 'M9 8 L14 3 L23 12 L18 17 Z';
const SMALL_HEART = 'M13 12 L8.5 7.5 Q7 5 9 3.5 Q11 2.5 13 5 Q15 2.5 17 3.5 Q19 5 17.5 7.5 Z';
const BURST = 'M13 2 L15 10 L23 7 L17 13 L23 19 L15 16 L13 24 L11 16 L3 19 L9 13 L3 7 L11 10 Z';
const WIDE =
  'M2 13 H6 M4 11 L2 13 L4 15 M24 13 H20 M22 11 L24 13 L22 15 ' +
  'M13 2 V6 M11 4 L13 2 L15 4 M13 24 V20 M11 22 L13 24 L15 22';

export const TALENT_ICON = {
  坚韧: { d: `${HEART} M13 11 V17 M10 14 H16`, f: HEART, c: 'hp-high' },
  远射: { d: `M3 23 L17 9 M12 9 H17 V14 ${o(21, 5, 3)}` },
  贯穿: amp(SKILL_ICON.pierce),
  余烬: amp(SKILL_ICON.flare),
  广域: { d: WIDE, dash: o(13, 13, 5) },
  速射: { d: 'M3 9 H19 M15 5 L19 9 L15 13 M7 17 H23 M19 13 L23 17 L19 21' },
  沉着: { d: HOURGLASS, f: 'M10 23 Q11 19 13 18 Q15 19 16 23 Z' },
  致命: { d: BURST, f: BURST, c: 'blood' },
  铁壁: { d: `M4 23 V15 H22 V23 Z M4 19 H22 M10 15 V19 M16 19 V23 ${SMALL_HEART}`, f: SMALL_HEART },
  重铠: { d: `${SHIELD} M8 7 H18 V13 Q18 17 13 20 Q8 17 8 13 Z`, f: SHIELD },
  余震: amp(SKILL_ICON.stomp),
  裂甲: amp(SKILL_ICON.cleave),
  匠心: { d: 'M5 21 L13 13 M11 8 L15 4 L22 11 L18 15 Z', f: 'M11 8 L15 4 L22 11 L18 15 Z', dash: o(13, 13, 11) },
  迅击: { d: 'M10 22 L18 14 M15 9 L19 5 L23 9 L19 13 Z M3 8 H9 M2 12 H8 M4 16 H10', f: 'M15 9 L19 5 L23 9 L19 13 Z' },
  坚守: { d: `${SHIELD} M10 8 H16 L10 17 H16 Z`, f: 'M10 8 H16 L10 17 H16 Z' },
  重锤: { d: `M6 23 L14 13 ${HAMMER} M11 10 L16 15`, f: HAMMER },
  疾影: amp(SKILL_ICON.windwalk),
  血战: { d: `${HEART} M8 14 H18`, f: HEART, c: 'blood' },
  连斩: amp(SKILL_ICON.dash),
  剑气: { d: 'M4 20 Q13 18 22 6 M7 22 Q15 20 23 11', c: 'ember' },
  嗜血: { d: WIDE, dash: o(13, 13, 5), c: 'blood' },
  无双: amp(SKILL_ICON.bladestorm),
  残影: { d: HOURGLASS, f: 'M10 23 Q11 19 13 18 Q15 19 16 23 Z' },
  剑神: { d: BURST, f: BURST, c: 'ember' },
  冰甲: { d: `${SHIELD} M13 6 V18 M8 12 H18 M10 9 L16 15 M16 9 L10 15`, f: SHIELD, c: 'frost' },
  死灵潮: amp(SKILL_ICON.raiseghoul),
  极寒: amp(SKILL_ICON.frostnova),
  噬魂: amp(SKILL_ICON.frostmourne),
  凋零: { d: WIDE, dash: o(13, 13, 5), c: 'frost' },
  符文速: { d: 'M4 18 L18 4 M12 4 H18 V10 M6 22 L20 8', c: 'frost' },
  永冬: { d: HOURGLASS, f: 'M10 23 Q11 19 13 18 Q15 19 16 23 Z', c: 'frost' },
  冰龙王: amp(SKILL_ICON.frostwyrm),
} as const satisfies Record<TalentName, Glyph>;
