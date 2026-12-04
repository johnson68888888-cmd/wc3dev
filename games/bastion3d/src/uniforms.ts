// Shared shader inputs (TSL uniforms) updated by the view each frame: time, boss rage, ground impacts, territory.
import { uniform, uniformArray } from 'three/tsl';
import { Vector4 } from 'three/webgpu';

/** Ground impact slots: (x, z, start time, strength); fxCrack cycles through them. */
export const IMPACTS = 4;
/** Backing values of GU.uImp (written by fxCrack). */
export const IMP_SLOTS = Array.from({ length: IMPACTS }, () => new Vector4(0, 0, -99, 0));
export const GU = {
  uTime: uniform(0),
  uRage: uniform(0),
  uImp: uniformArray<'vec4'>(IMP_SLOTS, 'vec4'),
  uShowTerr: uniform(0),
};
