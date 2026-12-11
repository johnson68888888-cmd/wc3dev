// Plate-armour kit: bevelled, layered, thick armour pieces painted with one KitLook. A hero builds its own look by
// picking pieces and changing their parameters (sizes, lames, spikes, horns, runes).
import { boneSpike, horn, plate } from './kit-core.ts';
import { greatHelm } from './kit-head.ts';
import { cuisse, greave, kneeCop, rerebrace, sabaton, spikedPauldron, vambrace } from './kit-limbs.ts';
import { greatsword } from './kit-sword.ts';
import { chestPlate, neckGuard, skull, skullBelt, tabard, thighLames } from './kit-torso.ts';

/** Every kit piece; each takes (F, look, …) and adds bevelled geometry to the figure being built. */
export const armorKit = {
  plate,
  boneSpike,
  horn,
  chestPlate,
  neckGuard,
  skullBelt,
  skull,
  thighLames,
  tabard,
  spikedPauldron,
  rerebrace,
  vambrace,
  cuisse,
  kneeCop,
  greave,
  sabaton,
  greatHelm,
  greatsword,
} as const;
