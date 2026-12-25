// Preserve the Tripo PBR maps. Select only the warm fissures, turquoise veins and blue inlays for emission.
import { blankMaps, perMaterial } from '@wc3dev/render';
import { mix, sin, smoothstep, texture, uniform, uv, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { CALDERA } from '../data/caldera.ts';
import { glowingVeins } from '../thornwood/glowing-veins.ts';

function lightMask(mat: T.MeshStandardMaterial, key: string) {
  if (!mat.map) return mat;
  const m = new T.MeshStandardNodeMaterial();
  m.map = mat.map;
  m.normalMap = mat.normalMap;
  m.normalScale.copy(mat.normalScale);
  m.roughnessMap = mat.roughnessMap;
  m.metalnessMap = mat.metalnessMap;
  m.roughness = mat.roughness;
  m.metalness = mat.metalness;
  m.side = mat.side;
  m.color.copy(mat.color);
  const molten = key === CALDERA || key === 'magma-colossus';
  if (molten) m.shadowSide = T.DoubleSide;
  m.userData.boss = Number(key === CALDERA);
  const kind = molten ? 'molten' : key === 'gem-mine' ? 'gems' : 'inlay';
  m.emissiveNode = lights[kind] ??= lightGraph(mat.map, kind);
  return m;
}
type Lit = 'molten' | 'gems' | 'inlay';
/** One graph of each kind; `first` gives the type of the map. */
const lights: Partial<Record<Lit, T.Node<'vec3'>>> = {};
function lightGraph(first: T.Texture, kind: Lit): T.Node<'vec3'> {
  const { r, g, b } = perMaterial(texture(first), (m: T.MeshStandardMaterial) => m.map ?? first);
  if (kind === 'molten') {
    const boss = perMaterial(uniform(0), (m) => m.userData.boss as number);
    const ember = smoothstep(0.39, 0.9, r).mul(smoothstep(0.14, 0.48, r.sub(g.mul(1.32))));
    const pulse = sin(uv().y.mul(52).add(uv().x.mul(37)).sub(corePhase.mul(4.6)))
      .mul(0.31)
      .add(1.12);
    const cracks = smoothstep(0.18, 0.53, r).mul(smoothstep(0.08, 0.35, r.sub(g.mul(1.73))));
    const molten = vec3(1.0, 0.138, 0.008)
      .mul(ember.add(cracks.mul(0.42)))
      .mul(coreHeat)
      .mul(pulse);
    const mask = smoothstep(0.16, 0.74, r).mul(smoothstep(0.045, 0.22, r.sub(g.mul(1.6))));
    return mix(vec3(1, 0.155, 0.014).mul(mask).mul(heat), molten, boss);
  }
  if (kind === 'gems') {
    const mask = smoothstep(0.015, 0.17, g.sub(r)).mul(smoothstep(0.01, 0.125, b.sub(r)));
    return vec3(0.05, 0.9, 0.84).mul(mask).mul(glimmer);
  }
  const mask = smoothstep(0.016, 0.08, b.sub(r)).mul(smoothstep(0.018, 0.105, b.sub(g)));
  return vec3(0.055, 0.29, 0.95).mul(mask).mul(glimmer);
}

export const coreHeat = uniform(1.65);
const corePhase = uniform(0);
const heat = uniform(1.55);
const glimmer = uniform(0.88);
export function pulseCanyon(time: number): void {
  corePhase.value = time;
  heat.value = 1.48 + 0.3 * Math.sin(time * 2.8) + 0.09 * Math.sin(time * 6.03);
  glimmer.value = 0.76 + 0.26 * Math.sin(time * 2.13);
}

function vortex(): T.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d');
  if (!c) throw Error('Portal texture needs a 2D context');
  const gradient = c.createRadialGradient(256, 256, 0, 256, 256, 256);
  gradient.addColorStop(0, '#0b112d');
  gradient.addColorStop(0.54, '#0a2855');
  gradient.addColorStop(0.83, '#125cc9');
  gradient.addColorStop(0.95, '#58d5fa');
  gradient.addColorStop(1, '#2073b2');
  c.fillStyle = gradient;
  c.fillRect(0, 0, 512, 512);
  c.translate(256, 256);
  for (let i = 1; i <= 260; i++) {
    const r = 249 * Math.sqrt(i / 260);
    const a = i * 2.4;
    c.beginPath();
    c.moveTo(r * Math.cos(a), r * Math.sin(a));
    for (let j = 1; j <= 14; j++) {
      const d = r * (1 - j * 0.023);
      c.lineTo(d * Math.cos(a + 0.07 * j), d * Math.sin(a + 0.07 * j));
    }
    c.strokeStyle = i % 7 ? '#70d9ff26' : '#d6ffff73';
    c.lineWidth = (i % 3) + 0.5;
    c.stroke();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(new T.CircleGeometry(0.251, 80), new T.MeshBasicMaterial({ map, side: T.DoubleSide }));
  mesh.position.set(-0.124, 0.466, 0);
  mesh.rotation.y = Math.PI / 2;
  return mesh;
}

const DARK = { value: 0 };
/** The surface as it is, on the Thornwood creatures' shader. */
function unlit(part: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>): T.Material {
  blankMaps(part);
  return glowingVeins(part.material, 'none', DARK) ?? part.material;
}

export function finishCanyon(root: T.Group, key: string): T.Mesh | undefined {
  const emissive = [CALDERA, 'magma-colossus', 'gem-mine', 'gate'].includes(key);
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    o.castShadow = o.receiveShadow = true;
    if (o instanceof T.SkinnedMesh) o.frustumCulled = false;
    if (!(o.material instanceof T.MeshStandardMaterial)) return;
    if (emissive) o.material = lightMask(o.material, key);
    else o.material = unlit(o as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>);
  });
  if (key === 'rails') {
    const extension = root.clone();
    extension.rotation.set(0, 0, 0);
    extension.scale.setScalar(1);
    extension.position.set(-0.975, 0, 0);
    root.add(extension);
  }
  if (key !== 'gate') return;
  const disk = vortex();
  disk.name = 'Vortex';
  root.add(disk);
  return disk;
}
