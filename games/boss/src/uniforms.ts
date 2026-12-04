// Shared shader inputs (TSL uniforms): time, boss rage, ground impact slots.
import { uniform, uniformArray } from 'three/tsl';
import { Vector4 } from 'three/webgpu';

export const IMPACTS = 3;
/** Backing values of GU.uImp: (x, z, start time, strength). */
export const IMP_SLOTS = Array.from({ length: IMPACTS }, () => new Vector4(0, 0, -99, 0));
export const GU = {
  uTime: uniform(0),
  uRage: uniform(0),
  uImp: uniformArray<'vec4'>(IMP_SLOTS, 'vec4'),
};
