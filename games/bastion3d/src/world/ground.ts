// Ground mesh (per map) and material (TSL): splat-blended baked layers, rock on cliffs (cliff-rock.ts), wet beds, AO,
// snow cover and rain wetness (weather-view.ts sets uSnow / uWet), boss-slam cracks, territory tint.
import { smooth } from '@wc3dev/core';
import { heightField, hillsH } from '@wc3dev/procgeo';
import { crackGlow, HeightCull, impactCracks, opaque, sstep } from '@wc3dev/render';
import {
  abs,
  cameraViewMatrix,
  clamp,
  int,
  max,
  min,
  mix,
  normalize,
  normalWorldGeometry,
  positionWorld,
  sin,
  smoothstep,
  step,
  texture,
  uniformArray,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { NO_DRAW } from '../app/env.ts';
import { DOMAIN_SOIL, SOIL_LOOK } from '../data/domain-soil.ts';
import { DOMAIN_IDS } from '../data/domains.ts';
import { CLIFF_LOOK, GROUND, GROUND_LOOK, groundGrid, hillsFor } from '../data/terrain.ts';
import { SNOW_LOOK, WET } from '../data/weather.ts';
import { type GroundName, groundLayer } from '../render/bake.ts';
import { MatteMaterial } from '../render/matte-mat.ts';
import { renderer, scene } from '../render/render.ts';
import { GU, IMPACTS } from '../render/uniforms.ts';
import { zoneTint } from '../scenario/zone-tex.ts';
import { cliffRock } from './cliff-rock.ts';
import { domainTex, ROW_STEP } from './domain-tex.ts';
import { fogLight } from './fog-tex.ts';
import { HALF } from './grid.ts';
import { groundY } from './heights.ts';
import { mapUV, siteTex, terrTex } from './site.ts';
import { splatTex, splatWidth } from './splat.ts';
import { inland } from './waters.ts';

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;

let hills = hillsFor(HALF);
/** Terrain height: the map's relief (heights.ts), hills rising beyond it except over the sea. */
export function groundH(x: number, z: number): number {
  const e = Math.max(Math.abs(x), Math.abs(z));
  const land = smooth(-GROUND.seaFade, 0, inland(x, z));
  return groundY(x, z) + hillsH(x, z, e, hills) * land;
}

const xz = positionWorld.xz;
const soils = DOMAIN_IDS.map((id) => DOMAIN_SOIL[id]);
/** Per domain: metres of a tile, whether it lies loose, and its layer among the fine ones. */
const SIZES = uniformArray<'float'>(soils.map((s) => s.size));
const LOOSE = uniformArray<'float'>(soils.map((s) => (s.loose ? 1 : 0)));
const LAYERS = uniformArray<'float'>(soils.map((s) => groundLayer(s.tile).layer));
const sp = texture(splatTex, xz.add(splatWidth.mul(0.5)).div(splatWidth));
const st = texture(siteTex, mapUV(xz));
const inMapE = smoothstep(GU.uMapHalf.sub(2), GU.uMapHalf.add(2), max(abs(xz.x), abs(xz.y))).oneMinus();
const forestW = mix(1, st.b, inMapE);
const wear = st.r.mul(inMapE);

/** Albedo+height and normal+roughness of one baked ground layer at uv. */
function tex(name: GroundName, u: V2): [V4, V4] {
  const { tx, layer } = groundLayer(name);
  return [texture(tx.alb, u).depth(int(layer)), texture(tx.nrm, u).depth(int(layer))];
}
/** One baked layer at two rotated scales, blended to hide tiling. */
function twoScale(name: GroundName, u1: V2, u2: V2): [V4, V4] {
  const mb = sp.a.mul(0.4).add(0.3);
  const [a1, n1] = tex(name, u1);
  const [a2, n2] = tex(name, u2);
  return [mix(a1, a2, mb), mix(n1, n2, mb)];
}
/** Blends the next layer in using its height (sharper, more natural transitions). */
function layer(acc: [V4, V4], a: V4, n: V4, w: F): [V4, V4] {
  const t = clamp(w.sub(0.5).mul(2.6).add(a.a.sub(acc[0].a).mul(1.6)).add(0.5), 0, 1).mul(step(0.001, w));
  return [mix(acc[0], a, t), mix(acc[1], n, t)];
}
function layers(): [V4, V4] {
  const rot = (x: number, y: number, s: number, o: number): V2 => vec2(dotXZ(x, y), dotXZ(-y, x)).mul(s).add(o);
  let acc = twoScale('dirt', xz.mul(0.27), rot(0.8, 0.6, 0.083, 0.31));
  const g = twoScale('grass', xz.mul(0.19), rot(0.6, -0.8, 0.125, 0.7));
  acc = layer(acc, g[0], g[1], sp.r.mul(wear.oneMinus()).mul(forestW.mul(-0.7).add(1)));
  const f = tex('forest', xz.mul(0.23));
  acc = layer(acc, f[0], f[1], smoothstep(0.15, 0.6, forestW).mul(wear.oneMinus()));
  const m = tex('mud', xz.mul(0.19));
  acc = layer(acc, m[0], m[1], max(sp.g, wear.mul(0.35).mul(sp.b.oneMinus())));
  const c = tex('cobble', xz.mul(0.55));
  return layer(acc, c[0], c[1], sp.b);
}
/** The ground of a neutral domain laid over all that: its own tile, taking over raggedly inside the border. */
function soil(acc: [V4, V4]): { acc: [V4, V4]; on: F; lit: F } {
  const own = texture(domainTex, mapUV(xz)).toVar();
  const row = int(own.g.mul(255 / ROW_STEP).add(0.5)).toVar();
  const { tx } = groundLayer('dirt');
  const u = xz.div(SIZES.element(row));
  const at = int(LAYERS.element(row));
  // loose ground lies at a second size too, patch by patch, so that it never seems to repeat
  const far = vec2(dotXZ(0.8, 0.6), dotXZ(-0.6, 0.8)).div(SIZES.element(row).mul(1.73)).add(0.37);
  const patch = smoothstep(0.3, 0.6, sp.r.mul(0.5).add(sp.a.mul(0.5))).mul(LOOSE.element(row));
  const a = mix(texture(tx.alb, u).depth(at), texture(tx.alb, far).depth(at), patch).toVar();
  const n = mix(texture(tx.nrm, u).depth(at), texture(tx.nrm, far).depth(at), patch);
  // stone by stone and clod by clod: the higher ones reach further out
  const lie = a.a.sub(0.5).add(sp.r.sub(0.5).mul(0.3)).mul(SOIL_LOOK.ragged);
  const on = clamp(own.r.mul(2).sub(0.5).add(lie.mul(own.r.oneMinus())), 0, 1)
    .mul(step(0.004, own.r))
    .toVar();
  // a tile's embers and inlays: one colour far above the others (stored as square roots)
  const lit = smoothstep(0.4, 0.62, max(a.r, a.b).sub(min(a.r, a.b)));
  return { acc: [mix(acc[0], a, on), mix(acc[1], n, on)], on, lit: lit.mul(on) };
}
function dotXZ(a: number, b: number): F {
  return xz.x.mul(a).add(xz.y.mul(b));
}

/**
 * How much snow lies here: unworn ground off the roads and the ledges of the rock, patchy (0 without the snow biome).
 */
function snowCover(rock: { nw: V3; on: F }): F {
  const S = SNOW_LOOK;
  const flat = mix(1, smoothstep(S.flat[0], S.flat[1], rock.nw.y), rock.on);
  const kept = wear.mul(S.wear).oneMinus().mul(sp.b.mul(S.road).oneMinus());
  return GU.uSnow
    .mul(flat)
    .mul(kept)
    .mul(mix(1, sp.a, S.patch));
}

function groundMat(): THREE.MeshStandardNodeMaterial {
  const m = new MatteMaterial({ roughness: 1, metalness: 0 });
  const own = soil(layers());
  const [acc, accN] = own.acc.map((n) => n.toVar());
  const tn = accN.xyz.mul(2).sub(1);
  const wn = normalWorldGeometry;
  const flat = normalize(vec3(tn.x.mul(1.2).add(wn.x), wn.y.mul(tn.z), tn.y.mul(1.2).add(wn.z)));
  const rock = cliffRock(acc, flat);
  const rgb = rock.rgb.toVar();
  let col: V3 = rgb.mul(rgb).mul(sp.a.mul(0.36).add(0.82));
  col = col.mul(mix(1, 0.45, st.g.mul(inMapE)));
  col = col.mul(mix(1, GROUND_LOOK.wet, smoothstep(GROUND_LOOK.wetFrom, GROUND_LOOK.wetTo, positionWorld.y)));
  const snow = snowCover(rock)
    .mul(mix(1, SOIL_LOOK.snow, own.on))
    .toVar();
  col = mix(col.mul(mix(1, WET.dark, GU.uWet)), vec3(...SNOW_LOOK.ground), snow);
  const hit = impactCracks(zoneTint(col, xz), xz, GU.uTime, IMPACTS).toVar();
  const terr = texture(terrTex, mapUV(xz)).r;
  const show = GU.uShowTerr;
  col = mix(
    hit.rgb,
    hit.rgb.mul(vec3(...GROUND_LOOK.tint)).add(vec3(...GROUND_LOOK.lift)),
    smoothstep(0.3, 0.55, terr).mul(show),
  );
  m.colorNode = opaque(col.mul(mix(0.55, 1, inMapE)).mul(fogLight(xz)));
  const rough = mix(accN.a, CLIFF_LOOK.rough, rock.on)
    .mul(0.45)
    .add(0.55)
    .mul(mix(1, WET.rough, GU.uWet));
  m.roughnessNode = clamp(mix(rough, SNOW_LOOK.rough, snow), WET.minRough, 1);
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(rock.nw, 0)).xyz);
  const line = smoothstep(0.3, 0.45, terr)
    .mul(sstep(0.6, 0.45, terr))
    .mul(show);
  const pulse = sin(GU.uTime.mul(SOIL_LOOK.rate).add(xz.x.mul(0.21)).add(xz.y.mul(0.17)));
  const ember = rgb.mul(rgb).mul(own.lit).mul(pulse.mul(SOIL_LOOK.breath).add(1).mul(SOIL_LOOK.glow));
  m.emissiveNode = crackGlow(hit)
    .add(ember.mul(rock.on.oneMinus()).mul(fogLight(xz)))
    .add(vec3(...GROUND_LOOK.line).mul(line));
  return m;
}

// stands in with the same attributes until groundBuild, so the shader compiled for it stays in use
const ground = new THREE.Mesh<THREE.BufferGeometry>(new THREE.PlaneGeometry().deleteAttribute('uv'), groundMat());
ground.receiveShadow = true;
ground.renderOrder = 1; // the dearest shader under everything: drawn last, the covered pixels cost nothing
scene.add(ground);
export let groundTiles: HeightCull | undefined;
export const tilesReady = NO_DRAW
  ? undefined
  : HeightCull.prepare(renderer).then((c) => {
      groundTiles = c;
    });
/** Shapes the terrain around the map on the grid (after genMap). */
export function groundBuild(): void {
  hills = hillsFor(HALF);
  ground.geometry.dispose();
  ground.geometry = heightField(groundGrid(HALF), groundH);
  groundTiles?.attach(ground.geometry);
}
