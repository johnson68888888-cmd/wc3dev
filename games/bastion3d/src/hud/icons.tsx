// Build bar icons: one stroked 26×26 SVG per building key.
import type { JSX } from 'preact';
import type { BuildingKey } from '../data/buildings.ts';

// functions, not shared VNodes: a VNode object must not be mounted twice
const PATHS: Partial<Record<BuildingKey, () => JSX.Element>> = {
  house: () => <path d="M4 14 L13 6 L22 14 M7 12 V21 H19 V12" />,
  saw: () => (
    <>
      <circle cx="13" cy="14" r="6" />
      <path d="M13 8 V5 M13 23 V20 M7 14 H4 M22 14 H19" />
    </>
  ),
  wall: () => (
    <path d="M5 22 V9 L7 6 L9 9 V22 M11 22 V8 L13 5 L15 8 V22 M17 22 V9 L19 6 L21 9 V22 M4 13 H22 M4 18 H22" />
  ),
  swall: () => <path d="M4 22 V9 H7 V12 H11 V9 H15 V12 H19 V9 H22 V22 Z M4 16 H22 M10 16 V22 M16 12 V16" />,
  tower: () => <path d="M8 22 L10 10 M18 22 L16 10 M7 10 H19 V6 H7 Z M9 6 L13 2 L17 6 M9 16 H17" />,
  ballista: () => <path d="M4 21 H22 M8 21 V17 H18 V21 M5 10 Q13 16 21 10 M13 17 V8 M13 5 L13 8 M11 7 L13 4 L15 7" />,
  barracks: () => <path d="M4 21 V12 L13 6 L22 12 V21 Z M10 21 V16 H16 V21 M20 6 V2 L24 4 L20 6" />,
};

export function BuildingIcon({ type }: { type: BuildingKey }): JSX.Element {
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
      {PATHS[type]?.()}
    </svg>
  );
}
