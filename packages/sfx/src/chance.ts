// The sounds' own random numbers. Whether a sound plays depends on what has been baked by then, so drawing from
// Math.random would shift every later spark on the screen by how busy the machine is.
import { rng } from '@wc3dev/core';

export const chance = rng(Date.now());
