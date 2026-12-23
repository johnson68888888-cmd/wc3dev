// The gold of the eclipsed god: the torn fire of his corona.

import { mix, smoothstep, vec3 } from 'three/tsl';
import type * as T from 'three/webgpu';

/** Torn sheets of the corona: white gold at the root, amber in the body, a deep glow where they go out. */
export function coronaMelt(heat: T.Node<'float'>, flow: T.Node<'float'>, fine: T.Node<'float'>): T.Node<'vec3'> {
  const k = heat.mul(0.95).add(flow.mul(0.55)).add(fine.mul(0.26)).sub(0.42);
  const skin = mix(vec3(0.2, 0.03, 0.004), vec3(0.62, 0.15, 0.015), smoothstep(0.06, 0.3, k));
  const body = mix(skin, vec3(1.45, 0.6, 0.13), smoothstep(0.26, 0.56, k));
  return mix(body, vec3(2.7, 2.05, 1.15), smoothstep(0.46, 0.8, k));
}
