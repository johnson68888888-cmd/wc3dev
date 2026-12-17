// The deputy's construction plan (design/autopilot.md 4.5): phases of goals, taken in order. Each think the city
// runs `always`, then walks the phases and takes the first step it can do; a goal it cannot reach yet (short of
// money or a site) falls through to later steps, so waiting never idles the builders. The current phase is the
// first one with an unmet goal; other brains read it.
import type { BuildingKey } from './buildings.ts';

/** Named conditions (ai/city-plan.ts GUARDS); a leading `!` negates. A step applies only when all hold. */
export type GuardName =
  | 'expedition'
  | 'nightmare'
  | 'training'
  | 'scarce'
  | 'heroUp'
  | 'tower'
  | 'barracks'
  | 'wave'
  | 'prepare'
  | 'underArmed'
  | 'glut'
  | 'fort'
  | 'fortOpen'
  | 'surplus'
  | 'settled'
  | 'foothold'
  | 'twoLabs'
  | 'weaponWait'
  | 'goldUnit';
type Guard = GuardName | `!${GuardName}`;

/** Named targets (ai/city-plan.ts CAPS): style rows, CITY and ARMY numbers, some growing while rich. */
export type CapName =
  | 'openingTowers'
  | 'firstTowers'
  | 'styleTowers'
  | 'grownStyleTowers'
  | 'grownTowers'
  | 'houses'
  | 'grownHouses'
  | 'styleBarracks'
  | 'armyBarracks'
  | 'saws'
  | 'grownSaws'
  | 'docks'
  | 'engines'
  | 'artillery'
  | 'grownWalls';

/** `build`/`hero` raise `key` to `upTo` (hero: the altar and shop, only for a delegated hero); `sites` widens the
 *  site search (`slice`, or that many sectors). `upgrade`, `research`, `recruit` act once. `stop` ends the think.
 *  With `halt`, a step that applies ends the think with its own result instead of falling through. */
export type Step = {
  readonly do: 'build' | 'hero' | 'upgrade' | 'research' | 'recruit' | 'stop';
  readonly key?: BuildingKey;
  readonly upTo?: number | CapName;
  readonly sites?: number | 'slice';
  readonly if?: readonly Guard[];
  readonly halt?: true;
  /** Protect this step's budget, but let other work proceed if a site or prerequisite is missing. */
  readonly prioritySite?: true;
};
type Phase = { readonly name: string; readonly steps: readonly Step[] };
export type CityPlan = { readonly always: readonly Step[]; readonly phases: readonly Phase[] };

const fortify = [
  { do: 'build', key: 'tower', upTo: 'grownStyleTowers', sites: 2 },
  { do: 'upgrade', key: 'tower' },
  { do: 'build', key: 'wall', upTo: 'grownWalls', sites: 2 },
  { do: 'upgrade', key: 'wall' },
] as const satisfies readonly Step[];

const expand = [
  { do: 'build', key: 'dock', upTo: 'docks' },
  { do: 'upgrade', key: 'dock' },
  { do: 'build', key: 'saw', upTo: 'saws' },
  { do: 'build', key: 'barracks', upTo: 'styleBarracks' },
  { do: 'research' },
  // A wood shortage need not leave the barracks idle while weapon research waits: rangers cost only gold.
  { do: 'recruit', if: ['weaponWait', 'goldUnit'], halt: true },
  { do: 'stop', if: ['weaponWait'] },
  { do: 'recruit', if: ['twoLabs'] },
  { do: 'upgrade', key: 'tower' },
  { do: 'recruit' },
  { do: 'build', key: 'house', upTo: 'houses' },
  { do: 'build', key: 'ballista', upTo: 'engines' },
  { do: 'build', key: 'catapult', upTo: 1 },
  { do: 'hero', key: 'shop', upTo: 1 },
  { do: 'build', key: 'well', upTo: 1 },
  { do: 'build', key: 'brazier', upTo: 1 },
  { do: 'build', key: 'lookout', upTo: 1 },
  { do: 'upgrade', key: 'ballista' },
  ...fortify,
] as const satisfies readonly Step[];

/** L3: the deputy builds the city around the player. */
const L3 = {
  always: fortify.map((s) => ({ ...s, if: ['prepare' as const] })),
  phases: [
    {
      name: '开局',
      steps: [
        { do: 'build', key: 'tower', upTo: 1 },
        // Establish income before committing all wood to tower upgrades.
        { do: 'build', key: 'house', upTo: 4 },
        { do: 'build', key: 'saw', upTo: 1, sites: 3 },
        { do: 'upgrade', key: 'saw' },
        { do: 'build', key: 'tower', upTo: 'openingTowers' },
        { do: 'hero', key: 'altar', upTo: 1 },
      ],
    },
    {
      name: '立足',
      steps: [
        { do: 'stop', if: ['!foothold', '!prepare'] },
        { do: 'build', key: 'barracks', upTo: 1 },
        { do: 'build', key: 'house', upTo: 1 },
        // Keep the next income for an absent barracks, without blocking dusk defenses.
        { do: 'stop', if: ['!barracks', '!prepare'] },
      ],
    },
    { name: '扩张', steps: expand },
  ],
} as const satisfies CityPlan;

/** L4: the whole campaign. */
const L4 = {
  always: [
    // A second training queue must not indefinitely lock both labs out of research.
    { do: 'research', if: ['training'] },
    { do: 'build', key: 'saw', upTo: 1, sites: 2 },
    { do: 'upgrade', key: 'saw', if: ['scarce'] },
    // Restore gold income after the earlier altar before starting the barracks.
    { do: 'build', key: 'house', upTo: 'houses', if: ['expedition', 'heroUp', '!wave'] },
    { do: 'build', key: 'barracks', upTo: 1, sites: 2, if: ['heroUp'], prioritySite: true },
    { do: 'build', key: 'saw', upTo: 'grownSaws', if: ['scarce', 'tower'] },
    // A wave closes ordinary construction; production and existing defenses keep running.
    { do: 'upgrade', key: 'tower', if: ['wave'] },
    { do: 'research', if: ['wave'] },
    { do: 'stop', if: ['wave'] },
  ],
  phases: [
    {
      name: '开局',
      steps: [
        // Houses pay for the altar and its first summon through their gold income.
        { do: 'build', key: 'house', upTo: 1 },
        { do: 'build', key: 'tower', upTo: 1 },
        // Give the Nightmare city its fifth income source and second tower before reserving altar funds.
        { do: 'build', key: 'house', upTo: 'houses', if: ['nightmare'] },
        { do: 'build', key: 'tower', upTo: 'firstTowers', if: ['nightmare'] },
        // With nests on the field, get the hero out for the first daylight window.
        { do: 'build', key: 'house', upTo: 4, if: ['expedition', '!nightmare'] },
        { do: 'hero', key: 'altar', upTo: 1, if: ['expedition'], prioritySite: true },
        // The next wave would outlast our fire: the opening towers go up before the rest of the houses.
        { do: 'build', key: 'tower', upTo: 'openingTowers', if: ['underArmed'] },
        { do: 'build', key: 'house', upTo: 'houses' },
        { do: 'hero', key: 'altar', upTo: 1, if: ['!expedition'], prioritySite: true },
        { do: 'stop', if: ['!tower'] },
      ],
    },
    {
      name: '立足',
      steps: [
        { do: 'build', key: 'tower', upTo: 'firstTowers' },
        // Production first: the second barracks, then the shop (potions), before upgrades.
        { do: 'build', key: 'barracks', upTo: 'armyBarracks' },
        { do: 'hero', key: 'shop', upTo: 1 },
        { do: 'upgrade', key: 'saw', if: ['!glut'] },
        { do: 'research', if: ['!fort'] },
        { do: 'upgrade', key: 'tower' },
      ],
    },
    {
      name: '布防',
      steps: [
        { do: 'research', if: ['fortOpen'] },
        { do: 'build', key: 'tower', upTo: 'openingTowers' },
        { do: 'build', key: 'house', upTo: 'grownHouses' },
        { do: 'build', key: 'tower', upTo: 'styleTowers' },
        { do: 'research' },
        { do: 'upgrade', key: 'ballista', if: ['surplus'] },
        { do: 'build', key: 'ballista', upTo: 'engines', if: ['surplus'] },
        { do: 'build', key: 'catapult', upTo: 'artillery' },
        { do: 'build', key: 'tower', upTo: 'grownTowers' },
        { do: 'stop', if: ['!settled'] },
      ],
    },
    { name: '扩张', steps: expand },
  ],
} as const satisfies CityPlan;

export const CITY_PLAN = { l3: L3, l4: L4 } as const satisfies Record<string, CityPlan>;
