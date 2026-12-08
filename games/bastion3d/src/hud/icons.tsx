// HUD icons: one stroked 26×26 SVG per building, unit, item, hero skill, order, action, resource.
import type { JSX } from 'preact';
import type { BuildingKey } from '../data/buildings.ts';
import type { ItemKey } from '../data/items.ts';
import type { SkillKey } from '../data/skills.ts';
import type { UnitKey } from '../data/units.ts';

const p = (d: string) => (): JSX.Element => <path d={d} />;

// functions, not shared VNodes: a VNode object must not be mounted twice
const PATHS = {
  cc: p('M5 22 V10 H8 V7 H11 V10 H15 V7 H18 V10 H21 V22 Z M11 22 V17 Q13 15 15 17 V22 M13 7 V2 L17 3.5 L13 5'),
  house: p('M4 14 L13 6 L22 14 M7 12 V21 H19 V12 M11 21 V16 H15 V21'),
  saw: () => (
    <>
      <circle cx="13" cy="14" r="6" />
      <path d="M13 8 V5 M13 23 V20 M7 14 H4 M22 14 H19 M9 10 L7 8 M17 18 L19 20 M17 10 L19 8 M9 18 L7 20" />
    </>
  ),
  wall: p('M5 22 V9 L7 6 L9 9 V22 M11 22 V8 L13 5 L15 8 V22 M17 22 V9 L19 6 L21 9 V22 M4 13 H22 M4 18 H22'),
  swall: p('M4 22 V9 H7 V12 H11 V9 H15 V12 H19 V9 H22 V22 Z M4 16 H22 M10 16 V22 M16 12 V16'),
  tower: p('M8 22 L10 10 M18 22 L16 10 M7 10 H19 V6 H7 Z M9 6 L13 2 L17 6 M9 16 H17'),
  ballista: p('M4 21 H22 M8 21 V17 H18 V21 M5 10 Q13 16 21 10 M13 17 V8 M13 5 L13 8 M11 7 L13 4 L15 7'),
  barracks: p('M4 21 V12 L13 6 L22 12 V21 Z M10 21 V16 H16 V21 M20 6 V2 L24 4 L20 6'),
  shop: p('M3 10 L6 4 H20 L23 10 Z M3 10 Q6 13 9.5 10 Q13 13 16.5 10 Q20 13 23 10 M5 12 V22 H21 V12 M9 22 V16 H17 V22'),
  altar: p('M4 22 H22 M6 22 V18 H20 V22 M8 18 V14 H18 V18 M13 14 V10 M10.5 7 Q13 2 15.5 7 Q13 11 10.5 7'),
  // soldiers
  ranger: p('M8 4 Q19 13 8 22 M8 4 V22 M4 13 H21 M18 10 L21 13 L18 16'),
  sniper: () => (
    <>
      <circle cx="13" cy="13" r="6.5" />
      <path d="M13 3 V9 M13 17 V23 M3 13 H9 M17 13 H23" />
    </>
  ),
  hero: p('M5 11 L8 6 L11 9 L13 4 L15 9 L18 6 L21 11 Z M7 11 V14 H19 V11 M9 22 L13 14 L17 22 M13 18 V22'),
  // items
  sword: p('M4 22 L16 10 M14 6 L20 6 L20 12 M12 14 L8 10 M6 18 L8 20'),
  armor: p('M8 4 L13 7 L18 4 L22 8 L19 11 V22 H7 V11 L4 8 Z M13 7 V22 M7 15 H19'),
  boots: p('M8 3 H14 V15 L21 18 V22 H6 V17 Z M8 9 H14 M3 10 H6 M2 14 H6'),
  scope: () => (
    <>
      <circle cx="13" cy="15" r="5" />
      <circle cx="13" cy="15" r="1.5" />
      <path d="M13 3 V7 M9 5 L13 3 L17 5" />
    </>
  ),
  gloves: p(
    'M7 22 V12 V6 Q8.5 4.5 10 6 V11 V4 Q11.5 2.5 13 4 V11 V5 Q14.5 3.5 16 5 V13 L19 10 Q21 10 20 13 L16 20 V22',
  ),
  blade: p('M4 8 Q13 14 22 8 M13 11 V23 M11 21 H15 M13 3 L14.5 6.5 L18 7 L14.5 7.5 L13 11 L11.5 7.5 L8 7 L11.5 6.5 Z'),
  cloak: p('M9 3 H17 L18 7 Q21 14 22 22 Q17 20 13 22 Q9 20 4 22 Q5 14 8 7 Z M8 7 Q13 10 18 7 M13 10 V22'),
  potion: p('M10 3 H16 M11 3 V9 L6 17 Q5 22 10 22 H16 Q21 22 20 17 L15 9 V3 M8 15 H18'),
  zombie: () => (
    <>
      <path d="M6 13 A7 7 0 1 1 20 13 V17 L17 18 V22 H9 V18 L6 17 Z M11 22 V19.5 M15 22 V19.5" />
      <circle cx="10" cy="12.5" r="1.6" />
      <circle cx="16" cy="12.5" r="1.6" />
    </>
  ),
  // hero skills, the learn page and talents
  pierce: p('M3 13 H21 M17 9 L21 13 L17 17 M7 9 V17 M12 9 V17'),
  flare: p('M13 3 Q19 10 17 16 Q16 22 13 22 Q10 22 9 17 Q8 13 11 10 Q11 14 13 15 Q15 10 13 3 Z'),
  aura: () => (
    <>
      <circle cx="13" cy="13" r="3" />
      <circle cx="13" cy="13" r="7.5" stroke-dasharray="2.5 2.5" />
      <path d="M13 2 V4 M13 22 V24 M2 13 H4 M22 13 H24" />
    </>
  ),
  instinct: () => (
    <>
      <path d="M3 13 Q13 4 23 13 Q13 22 3 13 Z" />
      <circle cx="13" cy="13" r="3" />
    </>
  ),
  dawn: p('M3 19 H23 M7 19 A6 6 0 0 1 19 19 M13 6 V9 M5.5 10.5 L7.5 12.5 M20.5 10.5 L18.5 12.5 M6 23 H20'),
  iron: p('M6 4 H20 V14 Q20 20 13 23 Q6 20 6 14 Z M6 10 H20 M13 10 V23 M9 7 H11 M15 7 H17'),
  stomp: p('M4 20 H22 M9 20 V9 H17 V20 M7 9 H19 M3 15 L6 17 M23 15 L20 17 M2 21 L5 22 M24 21 L21 22'),
  bulwark: p('M5 5 H21 V13 Q21 19 13 23 Q5 19 5 13 Z M9 9 H17 M9 13 H17 M9 17 H17'),
  mend: p('M4 22 V12 L13 5 L22 12 V22 Z M13 11 V19 M9 15 H17'),
  cleave: p('M5 21 L17 9 M14 4 Q22 6 22 14 Q18 10 14 4 Z M7 6 Q12 4 15 6 M19 18 Q20 21 16 22'),
  unbowed: p('M13 3 L21 6 V12 C21 17 17.5 20.5 13 23 C8.5 20.5 5 17 5 12 V6 Z M9 13 L12 16 L17 10'),
  learn: p('M13 22 V8 M7 14 L13 8 L19 14 M7 4 H19'),
  talent: p('M13 3 L15.5 10 H23 L17 14.5 L19.5 22 L13 17.5 L6.5 22 L9 14.5 L3 10 H10.5 Z'),
  // orders
  move: p('M5 21 L19 7 M11 7 H19 V15'),
  stop: p('M10 4 H16 L22 10 V16 L16 22 H10 L4 16 V10 Z M9 13 H17'),
  hold: p('M13 3 L21 6 V12 C21 17 17.5 20.5 13 23 C8.5 20.5 5 17 5 12 V6 Z M13 8 V18'),
  attack: p('M21 3 L22.5 4.5 L10.5 16.5 L9 15 Z M6.5 13 L13 19.5 M8 18 L4 22'),
  patrol: p('M5 9 H19 M16 6 L19 9 L16 12 M21 17 H7 M10 14 L7 17 L10 20'),
  // actions
  build: p('M4 22 L13 13 M10 7.5 L15 3 L23 10 L18.5 14.5 Z'),
  repair: p('M16 4 A5 5 0 0 0 11.5 10.5 L4 18 L8 22 L15.5 14.5 A5 5 0 0 0 22 10 L18.5 11.5 L14.5 7.5 Z'),
  upgrade: p('M6 13 L13 6 L20 13 M6 20 L13 13 L20 20'),
  demolish: p('M5 21 L9 17 M4 9 L17 22 M9 4 L22 17 M12 6.5 L19.5 14'),
  back: p('M16 5 L8 13 L16 21'),
  allsol: () => (
    <>
      <circle cx="7" cy="10" r="2.5" />
      <circle cx="13" cy="8" r="2.5" />
      <circle cx="19" cy="10" r="2.5" />
      <path d="M3 21 Q3 15 7 15 Q10 15 10.5 17 M8 21 Q8 13 13 13 Q18 13 18 21 M15.5 17 Q16 15 19 15 Q23 15 23 21" />
    </>
  ),
  callWave: p('M4 11 V15 H8 L19 21 V5 L8 11 Z M8 15 L10 21 H13 L12 17'),
  // resources (top bar)
  gold: () => (
    <>
      <circle cx="13" cy="13" r="8.5" />
      <path d="M13 8.5 V17.5 M10 10.5 H15 Q16.5 10.5 16.5 12 Q16.5 13 15 13 H11" />
      <path d="M11 13 Q9.5 13 9.5 14.5 Q9.5 15.5 11 15.5 H16" />
    </>
  ),
  wood: () => (
    <>
      <ellipse cx="19" cy="13" rx="3" ry="5" />
      <path d="M19 8 H7 Q4 8 4 13 Q4 18 7 18 H19 M18 12 L19.5 14" />
    </>
  ),
  pop: p('M6 15 A7 7 0 0 1 20 15 V17 H6 Z M13 8 V5 M3 21 Q13 17 23 21'),
  kills: p('M5 5 L21 21 M21 5 L5 21 M3.5 9.5 L9.5 3.5 M16.5 3.5 L22.5 9.5'),
} as const satisfies Record<BuildingKey | UnitKey | ItemKey | SkillKey, () => JSX.Element> &
  Record<string, () => JSX.Element>;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }): JSX.Element {
  return (
    <svg
      class="ic"
      viewBox="0 0 26 26"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]()}
    </svg>
  );
}
