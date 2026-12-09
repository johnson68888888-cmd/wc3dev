// Height fog for scene.fogNode: exp² falloff in distance, density thinning with world height, moon in-scatter tint.
import { cameraPosition, densityFogFactor, exp, fog, max, mix, normalize, positionWorld, uniform } from 'three/tsl';
import type * as THREE from 'three/webgpu';

/** `density`: exp² density at y = 0, falling off as exp(-falloff · y); moon-facing rays blend to `moonTint`. */
export interface HeightFogOpts {
  color: THREE.Color;
  moonDir: THREE.Vector3;
  moonTint: THREE.Color;
  density: number;
  falloff: number;
  /** Moon in-scatter: blend amount at the moon, and the exponent that narrows the glow around it. */
  moonAmount: number;
  moonPower: number;
}

export interface HeightFog {
  node: THREE.Node<'vec4'>;
  /** 0 clear .. 1 fully fogged at the fragment: additive layers drawn with `fog: false` scale by 1 - factor. */
  factor: THREE.Node<'float'>;
  /** Tuned per frame / weather; the colour object passed in is read live. */
  density: THREE.UniformNode<'float', number>;
  falloff: THREE.UniformNode<'float', number>;
}

export function heightFog(o: HeightFogOpts): HeightFog {
  const density = uniform(o.density);
  const falloff = uniform(o.falloff);
  const uColor = uniform(o.color);
  const uMoon = uniform(o.moonDir);
  const view = normalize(positionWorld.sub(cameraPosition));
  const glow = max(view.dot(uMoon), 0).pow(o.moonPower).mul(o.moonAmount);
  const tinted = mix(uColor, uniform(o.moonTint), glow);
  const local = density.mul(exp(max(positionWorld.y, 0).mul(falloff).negate()));
  const factor = densityFogFactor(local);
  return { node: fog(tinted, factor), factor, density, falloff };
}
