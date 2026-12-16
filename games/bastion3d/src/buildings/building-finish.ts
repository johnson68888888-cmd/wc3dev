// The study uses baked mesh visibility and per-surface masks on the original 2K UV layout.
import {
  abs,
  attribute,
  clamp,
  dot,
  float,
  max,
  mix,
  normalView,
  positionLocal,
  smoothstep,
  texture,
  uv,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { BUILDING_SURFACES, STUDY_FINISH as F } from '../data/building-study.ts';
import type { BuildingKey } from '../data/buildings.ts';

function channels(source: THREE.MeshStandardMaterial) {
  if (!source.map || !source.roughnessMap || !source.normalMap) throw new Error('Missing building PBR maps');
  const base = texture(source.map, uv());
  const mr = texture(source.roughnessMap, uv());
  const ao = attribute('color', 'vec3').r;
  const luma = dot(base.rgb, vec3(...F.luma));
  const broad = dot(texture(source.map, uv()).bias(float(F.relief)).rgb, vec3(...F.luma));
  const micro = clamp(luma.add(0.035).div(broad.add(0.035)), 0.76, 1.26);
  const ground = smoothstep(0, F.ground, positionLocal.y).mul(0.21).add(0.79);
  const pigment = base.rgb
    .mul(micro)
    .mul(clamp(ao.mul(0.78).add(0.48), 0.48, 1.13))
    .mul(ground);
  const gold = smoothstep(0.026, 0.16, base.r.sub(base.b)).mul(smoothstep(0.002, 0.042, base.g.sub(base.b)));
  const red = smoothstep(0.04, 0.36, base.r.sub(base.g.mul(1.45)));
  const blue = smoothstep(0.01, 0.17, base.b.sub(base.r));
  const green = smoothstep(0.035, 0.37, base.g.sub(max(base.r, base.b)));
  const aqua = smoothstep(0.04, 0.26, base.g.sub(base.r));
  return { base, mr, ao, luma, pigment, gold, red, blue, green, aqua };
}
type Channels = ReturnType<typeof channels>;

function finish(key: BuildingKey, c: Channels) {
  const { mr, base, luma, gold, red, blue } = c;
  const kind = BUILDING_SURFACES[key][0];
  const trim = gold.mul(red.oneMinus());
  const bright = smoothstep(0.21, 0.52, luma);
  const dark = smoothstep(0.02, 0.16, luma).oneMinus();
  switch (kind) {
    case 'bronze':
      return [mr.b, mr.g] as const;
    case 'shell':
    case 'tissue': {
      const wet = kind === 'shell' ? red.mul(0.37).add(dark.mul(0.26)) : red.mul(0.26).add(c.green.mul(0.39));
      return [
        dark.mul(kind === 'shell' ? 0.24 : 0.06),
        mr.g.mul(0.73).add(0.12).sub(wet).sub(bright.mul(0.14)),
      ] as const;
    }
    case 'iron':
      return [
        max(mr.b, trim.mul(0.77).add(dark.mul(0.27))),
        mr.g.mul(0.84).sub(trim.mul(0.24)).sub(blue.mul(0.18)),
      ] as const;
    case 'snow':
      return [max(mr.b, blue.mul(0.43).add(bright.mul(0.2))), mr.g.mul(0.72).add(0.22).sub(blue.mul(0.19))] as const;
    case 'brass':
    case 'cloth':
      return [max(mr.b, trim.mul(0.81)), mr.g.mul(0.85).add(0.13).sub(trim.mul(0.45))] as const;
    case 'paint':
      return [dark.mul(0.56), mr.g.mul(0.74).add(0.09)] as const;
    case 'stone':
      return [trim.mul(0.52), mr.g.mul(0.69).add(0.19).sub(c.aqua.mul(0.49))] as const;
    case 'clay':
      return [mr.b.mul(0.34), mr.g.mul(0.8).add(0.06).sub(red.mul(0.1))] as const;
    case 'wood':
      return [
        max(mr.b.mul(0.48), dark.mul(0.24)),
        mr.g.mul(0.8).add(0.11).sub(bright.mul(0.15)).sub(base.b.mul(0.04)),
      ] as const;
  }
}

function glow(key: BuildingKey, c: Channels) {
  const { mr, base, gold, blue, red, green, aqua } = c;
  const y = positionLocal.y;
  switch (BUILDING_SURFACES[key][1]) {
    case 'sun':
      return mix(vec3(...F.magic), vec3(...F.sun), smoothstep(2, 3, y)).mul(mr.r.pow(2));
    case 'windows':
      return vec3(...F.flame)
        .mul(gold)
        .mul(smoothstep(0.42, 0.83, base.r))
        .mul(0.56);
    case 'beacon':
      return vec3(...F.flame)
        .mul(gold)
        .mul(smoothstep(2.85, 3.65, y))
        .mul(1.4);
    case 'water':
      return vec3(...F.magic)
        .mul(aqua)
        .mul(0.11);
    case 'ice':
      return vec3(...F.ice)
        .mul(blue)
        .mul(smoothstep(0.17, 0.58, base.b));
    case 'fire':
      return vec3(...F.flame)
        .mul(smoothstep(0.86, 1.3, y))
        .mul(smoothstep(0.16, 0.74, base.r))
        .mul(1.8);
    case 'heart':
      return vec3(...F.blood)
        .mul(red)
        .mul(smoothstep(0.19, 0.64, base.r))
        .mul(smoothstep(1.35, 3, y).add(0.24));
    case 'throat':
      return vec3(...F.blood)
        .mul(red)
        .mul(smoothstep(0.18, 0.67, base.r))
        .mul(0.62);
    case 'acid':
    case 'venom':
      return vec3(...F.venom)
        .mul(green)
        .mul(smoothstep(0.21, 0.67, base.g));
    case 'none':
      return vec3(0);
  }
}

/** Instance materials share the game's light rig and sky. A sheen on polished surfaces follows the viewing angle. */
export function buildingFinish(key: BuildingKey, source: THREE.MeshStandardMaterial): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial();
  const c = channels(source);
  const [metal, rough] = finish(key, c);
  mat.name = `Tripo ${key}`;
  mat.map = source.map;
  mat.roughnessMap = source.roughnessMap;
  mat.metalnessMap = source.metalnessMap;
  mat.normalMap = source.normalMap;
  for (const map of [mat.map, mat.normalMap, mat.roughnessMap]) if (map) map.anisotropy = F.anisotropy;
  mat.normalScale.copy(source.normalScale).multiplyScalar(F.normal);
  mat.colorNode = c.pigment;
  mat.roughnessNode = clamp(rough, 0.18, 0.94);
  mat.metalnessNode = clamp(metal, 0, 0.92);
  const reflection = max(dot(normalView, vec3(...F.rim)), 0).pow(9);
  const fresnel = float(1).sub(abs(normalView.z)).pow(3);
  const sheen = reflection.mul(1.75).add(fresnel.mul(0.6)).mul(metal).mul(c.ao);
  mat.emissiveNode = c.pigment.mul(sheen.add(0.045)).add(glow(key, c));
  return mat;
}
