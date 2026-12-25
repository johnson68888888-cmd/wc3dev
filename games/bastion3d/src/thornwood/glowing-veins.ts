// Light in the veins, eyes and gems of the Thornwood's creatures, found by colour on their own surface map. One node
// graph for all of them and for the canyon's, which have none: what differs is numbers, so they share one shader.
import { perMaterial } from '@wc3dev/render';
import { dot, max, mix, smoothstep, texture, uniform } from 'three/tsl';
import * as T from 'three/webgpu';

/** What shines: colour · `by` + max(green, blue) · `cool`, from `edge` up; `gate` 1 leaves out what has no green. */
interface Shine {
  by: readonly [number, number, number];
  cool: number;
  edge: number;
  gate: number;
}
const SHINE = {
  red: { by: [1, 0, 0], cool: -1.6, edge: 0.2, gate: 0 },
  violet: { by: [0, -1.45, 1], cool: 0, edge: 0.2, gate: 0 },
  cyan: { by: [-1.65, 0, 0], cool: 1, edge: 0.115, gate: 0 },
  green: { by: [0, 1, -1.1], cool: 0, edge: 0.2, gate: 0 },
  amber: { by: [1, 0, -3], cool: 0, edge: 0.52, gate: 1 },
  none: { by: [0, 0, 0], cool: 0, edge: 1, gate: 0 },
} as const satisfies Record<string, Shine>;
export type Tone = keyof typeof SHINE;

/** How bright one creature's veins are now; its materials all read the same one. */
export interface Light {
  value: number;
}
interface Veins {
  by: T.Vector3;
  shine: Shine;
  light: Light;
}
const of = (m: T.Material) => m.userData.veins as Veins;
function veins(first: T.Texture): T.Node<'vec3'> {
  const c = perMaterial(texture(first), (m: T.MeshStandardMaterial) => m.map as T.Texture).rgb;
  const by = perMaterial(uniform(new T.Vector3()), (m) => of(m).by);
  const cool = perMaterial(uniform(0), (m) => of(m).shine.cool);
  const edge = perMaterial(uniform(0), (m) => of(m).shine.edge);
  const gate = perMaterial(uniform(0), (m) => of(m).shine.gate);
  const light = perMaterial(uniform(1), (m) => of(m).light.value);
  const mask = dot(c, by)
    .add(max(c.g, c.b).mul(cool))
    .mul(mix(1, smoothstep(0.075, 0.31, c.g), gate));
  return c.mul(smoothstep(edge, edge.add(0.21), mask)).mul(light);
}
let graph: T.Node<'vec3'> | undefined;

/** `src` with veins of that tone alight; undefined when it has no surface map to find them on. */
export function glowingVeins(
  src: T.MeshStandardMaterial,
  tone: Tone,
  light: Light,
): T.MeshStandardNodeMaterial | undefined {
  if (!src.map) return undefined;
  const m = new T.MeshStandardNodeMaterial();
  m.copy(src);
  const shine = SHINE[tone];
  m.userData.veins = { by: new T.Vector3(...shine.by), shine, light } satisfies Veins;
  graph ??= veins(src.map);
  m.emissiveNode = graph;
  return m;
}
