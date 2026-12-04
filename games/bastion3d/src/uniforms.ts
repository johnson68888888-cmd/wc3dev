// Shared shader inputs (TSL uniforms) updated by the view each frame: time, boss rage, ground impacts, territory.
import { Impacts } from '@wc3dev/render';
import { uniform } from 'three/tsl';

export const GU = {
  uTime: uniform(0),
  uRage: uniform(0),
  uShowTerr: uniform(0),
};
/** Ground crack slots (fxCrack cycles through them). */
export const IMPACTS = new Impacts(4);
