// The surface of the ground, the grass and the distant pines: wide, seen at a slant, all facing up.
import { mix, specularF90 } from 'three/tsl';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { GU } from './uniforms.ts';

/** Reflectance at a grazing angle when dry, the same as from above (three takes 1). */
const DRY = 0.04;

/**
 * A standard surface that glints at a slant only when wet: dry, whole woods and meadows turned white against the sun.
 */
export class MatteMaterial extends MeshStandardNodeMaterial {
  override setupSpecular(): void {
    super.setupSpecular();
    specularF90.assign(mix(DRY, 1, GU.uWet));
  }
}
