// Install one painted, two-joint figure per crowd while retaining its existing shadow proxy and instance buffers.
import { type Crowd, crowdPosition } from '@wc3dev/figure';
import { opaque, uRgb } from '@wc3dev/render';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { abs, attribute, clamp, dot, mix, normalView, positionViewDirection, pow, texture, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { SOL_STYLE } from '../data/pose.ts';
import { ZOMBIE_VIEW } from '../data/view.ts';
import { WET_UNIT } from '../data/weather.ts';
import { GU } from './uniforms.ts';

type Position = Parameters<typeof crowdPosition>;
interface FigureLook {
  piv: Position[0];
  pose: Position[1];
  rim: readonly [number, number, number];
  zombie?: boolean;
}

function painted(map: THREE.Texture, surface: THREE.Texture, look: FigureLook): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial();
  m.positionNode = crowdPosition(look.piv, look.pose, { blend: true });
  if (!look.zombie) {
    const blend = attribute<'vec4'>('aBlend', 'vec4');
    const pot = blend.w.floor().equal(SOL_STYLE.firebearer).and(attribute<'float'>('aPart', 'float').equal(6));
    // Hide the hand prop between release and the next pickup. The moving projectile has its own mesh.
    m.maskNode = pot.and(blend.z.greaterThanEqual(1)).and(blend.z.lessThan(2.82)).not();
  }
  map.anisotropy = 4;
  const dye = attribute<'vec4'>('aTint', 'vec4').rgb;
  const rgb = texture(map).rgb;
  const mr = texture(surface);
  m.colorNode = opaque(rgb.mul(dye).mul(mix(1, WET_UNIT.dark, GU.uWet)));
  m.roughnessNode = clamp(mr.g.mul(mix(1, WET_UNIT.rough, GU.uWet)), 0.26, 0.98);
  m.metalnessNode = mr.b.mul(0.67);
  const rim = pow(abs(dot(normalView, positionViewDirection)).oneMinus(), 3);
  const flash = look.zombie
    ? uRgb(ZOMBIE_VIEW.flash).mul(attribute<'vec4'>('aBlend', 'vec4').x).mul(rim.mul(2).add(0.5))
    : vec3(0);
  m.emissiveNode = uRgb(look.rim).mul(rim).add(flash);
  return m;
}

export async function installFigure(crowd: Crowd, url: string, look: FigureLook): Promise<void> {
  const { scene } = await new GLTFLoader().loadAsync(url);
  const mesh = scene.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  const source = mesh.geometry;
  const { map, metalnessMap } = mesh.material;
  if (!map || !metalnessMap || !source.index || !source.hasAttribute('_part') || !source.hasAttribute('_blend'))
    throw Error(`Incomplete figure ${mesh.name}`);
  const geo = crowd.geo;
  geo.deleteAttribute('aSkin');
  geo.deleteAttribute('color');
  for (const key of ['position', 'normal', 'uv']) geo.setAttribute(key, source.getAttribute(key));
  geo.setAttribute('aPart', source.getAttribute('_part'));
  geo.setAttribute('aPart2', source.getAttribute('_blend'));
  geo.setIndex(source.index);
  geo.computeBoundingSphere();
  crowd.mesh.material = painted(map, metalnessMap, look);
  mesh.material.dispose();
}
