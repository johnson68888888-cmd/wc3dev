// Shared shader inputs (TSL uniforms): time, boss rage, ground impact slots.
import { Impacts } from '@wc3dev/render';
import { uniform } from 'three/tsl';

export const GU = {
  uTime: uniform(0),
  uRage: uniform(0),
};
/** Ground crack slots (one per slam). */
export const IMPACTS = new Impacts(3);
