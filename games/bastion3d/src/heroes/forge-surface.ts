// Forge light on the skinned hero and boss meshes: their own PBR maps plus moonlit rim, visor eyes and ember veins.
import { perMaterial } from '@wc3dev/render';
import {
  dot,
  materialEmissive,
  metalness,
  normalView,
  positionGeometry,
  positionViewDirection,
  positionWorld,
  pow,
  sin,
  uniform,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

function veins(): THREE.Node<'float'> {
  const v = positionGeometry;
  const a = sin(
    v.x
      .mul(18)
      .add(v.z.mul(9))
      .add(sin(v.y.mul(16)).mul(1.9)),
  ).add(
    sin(
      v.y
        .mul(26)
        .add(v.z.mul(23))
        .add(sin(v.x.mul(29))),
    ),
  );
  const grain = sin(v.x.mul(85).add(v.y.mul(72)).add(v.z.mul(55))).mul(0.135);
  const fracture = a.add(grain).abs().smoothstep(0.005, 0.081).oneMinus();
  const tide = sin(v.y.mul(9).add(a.mul(1.2)))
    .mul(0.5)
    .add(0.5);

  return fracture.mul(tide);
}
// The skinned meshes use their original PBR maps. Add only the light from the forge, keeping one pass.
export function forgeSurface(
  mesh: THREE.Mesh,
  color: THREE.Color,
  weapon: boolean,
): { m: THREE.MeshStandardMaterial; light: THREE.Vector4; visor: THREE.Matrix4 } {
  const original = mesh.material as THREE.MeshStandardMaterial;
  const m = new THREE.MeshStandardNodeMaterial();
  THREE.MeshStandardMaterial.prototype.copy.call(m, original);
  const lamp: Lamp = { light: new THREE.Vector4(0, 0, 0, 0), visor: new THREE.Matrix4(), color };
  m.userData = lamp;
  m.emissiveNode = weapon ? weaponLight : bodyLight;
  mesh.material = m;
  return { m: m as unknown as THREE.MeshStandardMaterial, light: lamp.light, visor: lamp.visor };
}

/** The light one surface carries in `userData`; heroes and bosses share the node graphs below. */
interface Lamp {
  light: THREE.Vector4;
  visor: THREE.Matrix4;
  color: THREE.Color;
}
const lampOf = (m: THREE.Material) => m.userData as Lamp;
const weaponLight = forgeLight(true);
const bodyLight = forgeLight(false);
function forgeLight(weapon: boolean): THREE.Node<'vec3'> {
  const light = perMaterial(uniform(new THREE.Vector4()), (m) => lampOf(m).light);
  const visor = perMaterial(uniform(new THREE.Matrix4()), (m) => lampOf(m).visor);
  const color = perMaterial(uniform(new THREE.Color()), (m) => lampOf(m).color);
  const rim = pow(dot(normalView, positionViewDirection).abs().oneMinus(), 2);
  const p = visor.mul(vec4(positionWorld, 1)).xyz;
  const d = vec3(p.x.abs().sub(0.038), p.y.mul(2.85), p.z.mul(0.92)).length();
  const eyes = d.smoothstep(0.008, 0.036).oneMinus();
  const shimmer = sin(positionGeometry.y.mul(12)).mul(0.5).add(0.5).pow(5);
  const edge = light.x.mul(rim.mul(0.68).add(0.052)).mul(shimmer.mul(light.z).add(1));
  // Static bevels on the knight keep idle armour from pulsing.
  const pass = sin(positionGeometry.y.mul(5.1).add(positionGeometry.x.mul(1.3))).smoothstep(0.72, 1);
  const ice = metalness
    .mul(rim.mul(0.62).add(0.029))
    .add(materialEmissive.b.mul(0.4))
    .mul(pass.mul(0.85).add(0.33))
    .mul(light.w.mul(0.72));
  const armor = rim
    .mul(light.y)
    .add(ice)
    .mul(positionWorld.y.sub(light.x).smoothstep(-0.23, -0.1).oneMinus())
    .add(eyes.mul(light.z));
  const embers = veins()
    .mul(rim.add(0.07))
    .mul(light.w)
    .mul(0.82)
    .mul(vec3(0.4, 0.082, 1.55));
  return materialEmissive.add(color.mul(weapon ? edge : armor)).add(weapon ? vec3(0) : embers);
}
