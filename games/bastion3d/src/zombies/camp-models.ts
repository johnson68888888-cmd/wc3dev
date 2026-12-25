// Tripo camp markers leave room for the guards. Cleared and occupied slots share one mesh per tier.
import { type ModelPart, perMaterial } from '@wc3dev/render';
import { mix, positionGeometry as p, sin, smoothstep, texture, uniform, vec3 } from 'three/tsl';
import { MeshStandardNodeMaterial, type Texture } from 'three/webgpu';
import { CAMP_LOOK } from '../data/view.ts';
import { type DressName, dressModel } from '../render/dress-models.ts';
import { prop } from '../render/prop.ts';
import { GU } from '../render/uniforms.ts';

// The chalice and bone stay dark. Light travels only through the coloured inlay and the faceted ruby.
type Inlay = { ruby: number; lit: number; ember: number };
const of = (key: keyof Inlay) => perMaterial(uniform(0), (m) => (m.userData as Inlay)[key]);
function inlay(map: Texture) {
  const base = perMaterial(texture(map), (m: MeshStandardNodeMaterial) => m.map as Texture).rgb;
  const red = smoothstep(0.026, 0.23, base.r.sub(base.g.mul(2.3)).sub(base.b.mul(0.32)));
  const pink = red.mul(smoothstep(0.016, 0.125, base.b.sub(base.g)));
  const crystal = pink.mul(
    smoothstep(0.21, 0.38, p.sub(vec3(0.42, 0.77, CAMP_LOOK.altarZ + 0.18)).length()).oneMinus(),
  );
  const flow = sin(p.y.mul(6).sub(GU.uTime.mul(2.25)).add(p.x.mul(2)))
    .mul(0.5)
    .add(0.5);
  const facet = smoothstep(0.75, 1, sin(p.x.mul(22).add(p.y.mul(9)).sub(GU.uTime.mul(2.1))));
  const veins = vec3(0.85, 0.065, 0.009).mul(red).mul(flow.mul(0.49).add(0.16));
  const ruby = vec3(1.7, 0.028, 0.16).mul(crystal).mul(facet.mul(0.82).add(0.62));
  const colour = mix(veins, veins.mul(vec3(1, 0.22, 1)).add(ruby), of('ruby'));
  return colour.mul(of('lit')).add(of('ember'));
}
let shared: ReturnType<typeof inlay> | undefined;

/** What the horde has set up round the fire, the totem and the altar: metres from the middle, and turned by. */
const ROUND: readonly (readonly [name: DressName, x: number, z: number, turn: number])[][] = [
  [['bones', -2.2, -1.5, 0.4]],
  [
    ['cage', 2.4, -1.7, -0.5],
    ['bones', -2.3, -1.2, 2],
  ],
  [
    ['fungus', -2.7, -1.3, 0.8],
    ['totem', 2.8, -1.6, 0],
  ],
];
/** The markers' own surface with nothing alight, so that it needs no shader of its own. */
function plain(map: Texture | null): MeshStandardNodeMaterial {
  const surface = new MeshStandardNodeMaterial({ map, roughness: 0.85 });
  surface.userData = { ruby: 0, lit: 0, ember: 0 } satisfies Inlay;
  if (map) surface.emissiveNode = shared ??= inlay(map);
  return surface;
}
const round = (tier: number): ModelPart[] =>
  ROUND[tier].flatMap(([name, x, z, turn]) => {
    const model = dressModel(name);
    if (!model) return [];
    return [{ geo: model.near.clone().rotateY(turn).translate(x, 0, z), mat: plain(model.map) }];
  });

export const CAMP_MODELS = [
  { name: 'campfire', size: 1.75, z: CAMP_LOOK.flame.z },
  { name: 'campTotem', size: 3, z: CAMP_LOOK.totemZ },
  { name: 'campAltar', size: 3.6, z: CAMP_LOOK.altarZ },
].map(({ name, size, z }, tier) => {
  const others = round(tier);
  const { geo, mat } = prop(name, size, true);
  geo.rotateY(-Math.PI / 2).translate(0, 0, z);
  function variant(lit: boolean) {
    const surface = new MeshStandardNodeMaterial({
      map: mat.map,
      roughness: 0.85,
      color: lit ? 0xffffff : 0x85838c,
      emissive: lit ? 0x361609 : 0,
    });
    surface.userData = {
      ruby: Number(name === 'campAltar'),
      lit: Number(lit && name !== 'campfire'),
      ember: lit ? 0.012 : 0,
    } satisfies Inlay;
    if (mat.map) surface.emissiveNode = shared ??= inlay(mat.map);
    const parts: [{ geo: typeof geo; mat: typeof surface }, ...ModelPart[]] = [{ geo, mat: surface }, ...others];
    return { key: name + (lit ? '-lit' : '-dark'), parts };
  }
  return { lit: variant(true), dark: variant(false) };
});
