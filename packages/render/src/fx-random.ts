// The effects' own random numbers. three takes four of Math.random's for the id of every object, so with models still
// arriving each later spark would land elsewhere: a shot could not be repeated.
import { rng } from '@wc3dev/core';

export const fxRandom = rng(Date.now());
