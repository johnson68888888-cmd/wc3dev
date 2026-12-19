// Tripo camp markers leave room for the guards. Cleared and occupied slots share one mesh per tier.
import { perMaterial } from '@wc3dev/render';
import { mix, positionGeometry as p, sin, smoothstep, texture, uniform, vec3 } from 'three/tsl';
import { MeshStandardNodeMaterial, type Texture } from 'three/webgpu';
import { CAMP_LOOK } from '../data/view.ts';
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

export const CAMP_MODELS = [
  { name: 'campfire', size: 1.75, z: CAMP_LOOK.flame.z },
  { name: 'campTotem', size: 3, z: CAMP_LOOK.totemZ },
  { name: 'campAltar', size: 3.6, z: CAMP_LOOK.altarZ },
].map(({ name, size, z }) => {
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
    return { key: name + (lit ? '-lit' : '-dark'), parts: [{ geo, mat: surface }] };
  }
  return { lit: variant(true), dark: variant(false) };
});
