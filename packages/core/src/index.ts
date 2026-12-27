// @wc3dev/core public API: math, seeded random, noise, fixed-step loop, commands, events, packed stores,
// heaps, hashing, save slots, keyed data tables, branded ids.
// No three.js, no DOM.

export { BoxIndex } from './box-index.ts';
export type { Command, CommandDef, Commands, CommandTable, Recorded } from './commands.ts';
export { createCommands, replayer } from './commands.ts';
export type { Events } from './events.ts';
export { createEvents } from './events.ts';
export type { Hasher } from './hash.ts';
export { createHasher } from './hash.ts';
export type { Lang } from './i18n.ts';
export { addTable, currentLang, LANG_NAMES, LANGS, saveLang, t, tr, useLang } from './i18n.ts';
export type { Id } from './id.ts';
export type { Keyed } from './keyed.ts';
export { withKeys } from './keyed.ts';
export type { Rng } from './math.ts';
export {
  angDiff,
  clamp,
  crossed,
  hypot,
  lerp,
  lerpAngle,
  rearm,
  rng,
  rngStream,
  simCos,
  simSin,
  skipRandom,
  smooth,
  TAU,
} from './math.ts';
export type { MinHeap } from './min-heap.ts';
export { createMinHeap } from './min-heap.ts';
export { fbm3, noise3 } from './noise.ts';
export type { Packed, PackedCols, PackedSave, PackedSchema } from './packed.ts';
export { createPacked } from './packed.ts';
export type { SaveFault, SaveProblem, SaveSlots } from './save-slots.ts';
export { createSaveSlots, savedOr, saveFault } from './save-slots.ts';
export type { Shake } from './shake.ts';
export { createShake } from './shake.ts';
export { createGridHash, type GridHash, type GridHashOptions, GridSearch, NearRuns } from './spatial-hash.ts';
export type { StepLoop } from './step-loop.ts';
export { createStepLoop } from './step-loop.ts';
