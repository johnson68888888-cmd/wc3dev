// The study uses baked mesh visibility and per-surface masks on the original 2K UV layout.
import { shareGraph } from '@wc3dev/render';
import {
  abs,
  clamp,
  dot,
  Fn,
  float,
  If,
  max,
  mix,
  normalView,
  positionGeometry,
  positionLocal,
  positionViewDirection,
  reflectVector,
  sin,
  smoothstep,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { BasinKey } from '../data/building-flow.ts';
import type { StudyKey as BuildingKey } from '../data/building-study.ts';
import { BUILDING_SURFACES, CITY_SCALE, STUDY_FINISH as F } from '../data/building-study.ts';
import { PORT } from '../data/shots.ts';
import { SNOW_LOOK } from '../data/weather.ts';
import { GU } from '../render/uniforms.ts';
import { type Channels, channels, settled, type Traits, trait } from './building-channels.ts';
import {
  bannerPosition,
  buildingLamps,
  crownIce,
  floatingIce,
  harbourMotion,
  standardMotion,
} from './building-lights.ts';
import { basins, buildingWater } from './building-water.ts';
import { recruitmentPosition } from './recruitment-motion.ts';
import { cracked } from './wall-damage.ts';

type Mat = THREE.MeshStandardNodeMaterial;
// Pick out the silver relief over the door, the roof flashing and the metal trim. Keep snow and cloth matte.
function armour(key: BuildingKey, c: Channels) {
  const p = positionGeometry.div(CITY_SCALE);
  const wolf =
    key === 'cc'
      ? smoothstep(2.51, 2.71, p.z)
          .mul(smoothstep(0.37, 0.64, abs(p.x)).oneMinus())
          .mul(smoothstep(1.65, 2.12, p.y))
          .mul(smoothstep(2.97, 3.31, p.y).oneMinus())
      : float(0);
  const edge = smoothstep(0.014, 0.067, c.base.b.sub(c.base.r)).mul(smoothstep(0.32, 0.65, c.luma).oneMinus());
  const steel = max(wolf, max(c.mr.b, edge.mul(0.72)));
  return [steel, mix(c.mr.g.mul(0.63).add(0.32), float(0.21), steel)] as const;
}

function finish(key: BuildingKey, c: Channels) {
  const { mr, base, luma, gold, red, blue } = c;
  const kind = BUILDING_SURFACES[key][0];
  const trim = gold.mul(red.oneMinus());
  const bright = smoothstep(0.21, 0.52, luma);
  const dark = smoothstep(0.02, 0.16, luma).oneMinus();
  switch (kind) {
    case 'bronze':
      return [max(mr.b, trim.mul(0.95)), mr.g.mul(0.75).sub(trim.mul(0.19))] as const;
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
      return armour(key, c);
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

function heartbeat(c: Channels) {
  const y = positionGeometry.y;
  const phase = GU.uTime.mul(3.7).sub(y.mul(1.6));
  return vec3(...F.blood)
    .mul(c.red)
    .mul(smoothstep(0.19, 0.64, c.base.r))
    .mul(smoothstep(0.45, 1.7, y).add(0.24))
    .mul(sin(phase).mul(0.38).add(0.87));
}

function glow(key: BuildingKey, c: Channels, rank: THREE.Node<'float'>, portScale: THREE.Node<'float'>) {
  const { mr, base, gold, green, aqua } = c;
  const y = positionGeometry.y;
  switch (BUILDING_SURFACES[key][1]) {
    case 'ice':
      return crownIce(base.rgb);
    case 'sun':
      return mix(vec3(...F.magic), vec3(...F.sun), smoothstep(1.5, 2.1, y))
        .mul(mr.r.pow(2))
        .mul(sin(GU.uTime.mul(2.1)).mul(0.18).add(1.24));
    case 'windows':
      return vec3(...F.flame)
        .mul(gold)
        .mul(smoothstep(0.42, 0.83, base.r))
        .mul(GU.uNight.mul(0.51).add(0.56))
        .mul(
          sin(GU.uTime.mul(3.1).add(positionGeometry.x.mul(2)))
            .mul(0.08)
            .add(1),
        )
        .add(buildingLamps(key, base.rgb, rank));
    case 'beacon':
      return vec3(...F.flame)
        .mul(gold)
        .mul(smoothstep(1.85, 2.2, y.div(portScale)))
        .mul(1.4);
    case 'water':
      return vec3(...F.magic)
        .mul(aqua)
        .mul(0.11);
    case 'fire':
      return vec3(...F.flame)
        .mul(smoothstep(0.86, 1.3, y))
        .mul(smoothstep(0.16, 0.74, base.r))
        .mul(1.8);
    case 'heart':
    case 'throat':
      return heartbeat(c);
    case 'acid':
      return vec3(...F.venom)
        .mul(green)
        .mul(smoothstep(0.21, 0.67, base.g))
        .mul(
          sin(GU.uTime.mul(2.3).add(positionGeometry.x.mul(5)))
            .mul(0.25)
            .add(0.92),
        );
    case 'none':
      return buildingLamps(key, base.rgb, rank);
  }
}

// Reflected light follows the normal map and the camera, with a broad sky and narrow warm highlights.
function highlights(c: Channels, metal: THREE.Node<'float'>, rough: THREE.Node<'float'>) {
  const gloss = rough.oneMinus();
  const rim = float(1)
    .sub(clamp(dot(normalView, positionViewDirection), 0, 1))
    .pow(4);
  const sky = smoothstep(-0.08, 0.28, reflectVector.y);
  const stripe = abs(reflectVector.y.sub(0.32)).mul(6).oneMinus().max(0).pow(2);
  const flash = max(dot(reflectVector, vec3(...F.key)), 0).pow(gloss.mul(55).add(8));
  const cool = vec3(...F.sky).mul(sky.mul(0.32).add(stripe.mul(1.15)).add(rim.mul(0.82)));
  const warm = vec3(...F.glint).mul(flash.mul(4.2));
  const tint = c.base.rgb.sqrt().mul(0.76).add(0.24);
  return cool.add(warm).mul(tint).mul(gloss.pow(2)).mul(metal).mul(c.ao).mul(GU.uNight.mul(-0.68).add(1));
}

// One program across buildings. The material's number selects the finish and local sources.
const designs = Object.keys(BUILDING_SURFACES) as BuildingKey[];
const finishes = Map.groupBy(designs, (k) => (k === 'cc' ? k : BUILDING_SURFACES[k][0]));
function shade(all: Channels, rank: THREE.Node<'float'>, portScale: THREE.Node<'float'>) {
  const id = trait('finish');
  const response = Fn(() => {
    const c = settled(all);
    const result = vec2(0).toVar();
    for (const [k, ...others] of finishes.values()) {
      let use = id.equal(designs.indexOf(k));
      for (const other of others) use = use.or(id.equal(designs.indexOf(other)));
      If(use, () => {
        const pair = finish(k, c);
        result.assign(vec2(pair[0], pair[1]));
      });
    }
    return result;
  })();
  const emission = Fn(() => {
    const c = settled(all);
    const result = vec3(0).toVar();
    for (const k of designs)
      If(id.equal(designs.indexOf(k)), () => {
        result.assign(
          k === 'catapult'
            ? vec3(...F.flame)
                .mul(smoothstep(0.22, 0.6, c.base.r.sub(c.base.b)))
                .mul(smoothstep(0.42, 0.85, c.base.r))
                .mul(smoothstep(1.3, 2, positionGeometry.y))
                .mul(rank)
            : glow(k, c, rank, portScale),
        );
      });
    return result;
  })();
  return { metal: response.x, rough: response.y, emission, id };
}

/**
 * Building materials share one node graph, the game's light rig and sky. A sheen on polished surfaces follows the
 * viewing angle.
 */
export function buildingFinish(
  key: BuildingKey,
  source: THREE.MeshStandardMaterial,
  tier = 0,
  grass = false,
  basin?: BasinKey,
  model: string = key,
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial();
  mat.name = `Tripo ${key}`;
  mat.map = source.map;
  mat.roughnessMap = source.roughnessMap;
  mat.metalnessMap = source.metalnessMap;
  mat.normalMap = source.normalMap;
  for (const map of [mat.map, mat.normalMap, mat.roughnessMap]) if (map) map.anisotropy = F.anisotropy;
  mat.normalScale.copy(source.normalScale).multiplyScalar(F.normal);
  mat.userData = {
    finish: designs.indexOf(key),
    rank: tier,
    port: model === 'dock' ? PORT.scale : 1,
    grass: grass ? SNOW_LOOK.grass : 0,
    recess: model === 'barracks' ? 1 : 0,
    active: model === key ? 1 : model === 'mine' ? 2 : 0,
    basin: basin ? basins.indexOf(basin) : -1,
  } satisfies Traits;
  graph ??= surfaceGraph(mat);
  shareGraph(graph, mat);
  return mat;
}

/** The node graph of every building material, with a basin or without; `first` gives the texture types. */
let graph: Mat | undefined;
function surfaceGraph(first: Mat): Mat {
  const mat = new THREE.MeshStandardNodeMaterial();
  const c = channels(first);
  const rank = trait('rank');
  const { metal, rough, emission, id } = shade(c, rank, trait('port'));
  // Upgrade trim changes from the original finish to silver and then gold.
  const trim = smoothstep(0.1, 0.36, c.luma)
    .mul(smoothstep(0.65, 1.3, positionGeometry.y))
    .mul(smoothstep(0.16, 0.58, c.mr.b))
    .mul(rank.min(1));
  const alloy = mix(vec3(0.84, 1.16, 1.55), vec3(1.78, 1.14, 0.41), rank.sub(1).max(0));
  const tint = mix(c.pigment, c.pigment.mul(alloy), trim);
  const snow = GU.uSnow.mul(trait('grass')).mul(smoothstep(0, 0.55, positionGeometry.y));
  const recess = trait('recess').mul(smoothstep(0.02, 0.12, c.ao).oneMinus());
  mat.colorNode = mix(tint, vec3(...SNOW_LOOK.frost), snow).mul(recess.mul(0.94).oneMinus());
  const surface = clamp(rough, 0.18, 0.94);
  mat.roughnessNode = surface;
  mat.metalnessNode = clamp(metal.add(trim.mul(0.37)), 0, 0.92);
  const polish = highlights(c, clamp(metal, 0, 1), clamp(rough, 0.18, 0.94));
  const active = trait('active');
  const reflected = vec3(1, 0.58, 0.15)
    .mul(c.gold)
    .mul(smoothstep(0.13, 0.41, c.base.r))
    .mul(0.36);
  // weights of 0 and 1, not branches: a branch would write all the lamps' code out again
  const lit = mix(emission, reflected, active.equal(2).select(1, 0));
  const radiance = c.pigment.mul(0.045).add(polish).add(lit);
  const cold = id.equal(designs.indexOf('frost'));
  mat.emissiveNode = radiance.add(emission.mul(rank.mul(0.7)).mul(cold.select(1, 0)));
  const flags = id.equal(designs.indexOf('tower')).select(bannerPosition(rank), positionLocal);
  const city = id.equal(designs.indexOf('cc'));
  const cloth = city.or(id.equal(designs.indexOf('barracks'))).and(active.equal(1));
  const pier = id.equal(designs.indexOf('dock')).and(active.equal(1));
  const hired = id.equal(designs.indexOf('lordAltar')).or(id.equal(designs.indexOf('mercenaryCamp')));
  const rest = hired.and(active.equal(1)).select(recruitmentPosition, flags);
  const drift = cloth.select(standardMotion(city), pier.select(harbourMotion(), rest));
  mat.positionNode = cold.select(floatingIce(rank), drift);
  buildingWater(mat, first, trait('basin'), c.pigment, c.base.rgb);
  mat.colorNode = cracked(mat.colorNode as THREE.Node<'vec3'>);
  return mat;
}
