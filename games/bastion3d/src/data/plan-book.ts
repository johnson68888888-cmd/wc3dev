// Campaign plan selection. All tables use the same phase indices, so a style change preserves progress.
import type { DeputyStyle } from './ai.ts';
import { CITY_PLAN, type CityPlan, type Step } from './city-plan.ts';
import { HORDE_PLAN, type HordePhase } from './horde-plan.ts';

interface Book<T> {
  fallback: T;
  style?: Partial<Record<DeputyStyle, T>>;
  byDifficulty?: Readonly<Record<number, { fallback?: T; style?: Partial<Record<DeputyStyle, T>> }>>;
}

export function choosePlan<T>(book: Book<T>, style: DeputyStyle, diff: number): T {
  const match = book.byDifficulty?.[diff];
  return match?.style?.[style] ?? match?.fallback ?? book.style?.[style] ?? book.fallback;
}

const campaign = CITY_PLAN.l4;
const [opening, footing, defense, expansion] = campaign.phases;
function priorities(first: readonly Step[]): CityPlan {
  return {
    always: campaign.always,
    phases: [opening, { name: footing.name, steps: [...first, ...footing.steps] }, defense, expansion],
  };
}
export const townPlans: Book<CityPlan> = {
  fallback: campaign,
  style: {
    turtle: priorities([
      { do: 'build', key: 'tower', upTo: 'firstTowers' },
      { do: 'build', key: 'wall', upTo: 4, sites: 2 },
    ]),
    army: priorities([{ do: 'build', key: 'barracks', upTo: 'armyBarracks', sites: 2 }]),
  },
};
export const enemyPlans: Book<readonly HordePhase[]> = { fallback: HORDE_PLAN };
