// Install one painted, skinned figure per crowd while retaining its existing shadow proxy and instance buffers.

import type { Crowd } from '@wc3dev/figure';
import { opaque, perMaterial, shareGraph, uRgb } from '@wc3dev/render';
import {
  abs,
  attribute,
  bumpMap,
  clamp,
  dot,
  fract,
  mix,
  normalView,
  positionGeometry,
  positionViewDirection,
  pow,
  sin,
  smoothstep,
  texture,
  uniform,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { FATHER_TRACK } from '../data/father.ts';
import type { PortraitKey } from '../data/portraits.ts';
import { SOL_STYLE } from '../data/pose.ts';
import { ZOMBIE_VIEW } from '../data/view.ts';
import { WET_UNIT } from '../data/weather.ts';
import { ZOMBIE } from '../data/zombies.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { fatherFinish } from './father-finish.ts';
import { modelFiles } from './gltf.ts';
import { registerPortrait } from './portrait-studio.ts';
import { bakeSkin, type SkinSource, skinPosition } from './skin-palette.ts';
import { GU } from './uniforms.ts';

interface FigureLook {
  rate?: number;
  rim: readonly [number, number, number];
  zombie?: boolean;
  relief?: boolean;
  spider?: boolean;
}

/** What differs between figures on one node graph. */
interface Paint extends SkinSource {
  map: THREE.Texture;
  surface: THREE.Texture;
  rim: THREE.Color;
}
const paintOf = (m: THREE.Material) => m.userData as Paint;

/** Soldiers, zombies and relief zombies: one graph, so one generated shader, for each kind. */
const graphs = new Map<string, THREE.MeshStandardNodeMaterial>();
function painted(paint: Paint, look: FigureLook): THREE.MeshStandardNodeMaterial {
  const kind = `${!!look.zombie}:${!!look.relief}`;
  let graph = graphs.get(kind);
  if (!graph) {
    graph = paintGraph(paint, look);
    graphs.set(kind, graph);
  }
  const m = new THREE.MeshStandardNodeMaterial();
  shareGraph(graph, m);
  m.userData = paint;
  paint.map.anisotropy = 4;
  if (look.relief) paint.surface.anisotropy = 4;
  return m;
}

function paintGraph(first: Paint, look: FigureLook): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial();
  m.positionNode = skinPosition(first, !!look.zombie);
  if (!look.zombie) {
    const blend = attribute<'vec4'>('aBlend', 'vec4');
    const pot = blend.w.floor().equal(SOL_STYLE.firebearer).and(attribute<'float'>('aPart', 'float').equal(6));
    // Hide the hand prop between release and the next pickup. The moving projectile has its own mesh.
    m.maskNode = pot.and(blend.z.greaterThanEqual(1)).and(blend.z.lessThan(2.82)).not();
  }
  const ornate = look.relief;
  const tint = attribute<'vec4'>('aTint', 'vec4').rgb;
  // Preserve status tints. These large figures already carry their faction colours in the atlas.
  const dye = ornate ? mix(vec3(1), tint, 0.32) : tint;
  const rgb = perMaterial(texture(first.map), (o) => paintOf(o).map).rgb;
  const mr = perMaterial(texture(first.surface), (o) => paintOf(o).surface);
  // Use the existing instance tag so the Father and the camp bosses still share one pipeline.
  const active = attribute<'vec4'>('aBlend', 'vec4').w.floor().equal(FATHER_TRACK);
  if (ornate) m.normalNode = bumpMap(mr.r, look.zombie ? active.select(0.0018, 0.006) : uniform(0.006));
  const father = look.zombie && ornate ? fatherFinish(rgb, mr.rgb) : null;
  const base = ornate ? pow(rgb, vec3(0.87)).mul(1.08) : rgb;
  const color = father ? active.select(father.pigment, base) : base;
  m.colorNode = opaque(color.mul(dye).mul(mix(1, WET_UNIT.dark, GU.uWet)));
  const metal = smoothstep(0.12, 0.9, mr.b);
  m.roughnessNode = clamp(mr.g.mul(mix(1, WET_UNIT.rough, GU.uWet)).mul(mix(1, 0.71, metal)), 0.23, 0.98);
  m.metalnessNode = mr.b.mul(0.88);
  const rim = pow(abs(dot(normalView, positionViewDirection)).oneMinus(), 3);
  const flash = look.zombie
    ? uRgb(ZOMBIE_VIEW.flash).mul(attribute<'vec4'>('aBlend', 'vec4').x).mul(rim.mul(2).add(0.5))
    : vec3(0);
  const edge = ornate
    ? vec3(0.082, 0.074, 0.067).mul(mix(0.34, 1.18, metal))
    : perMaterial(uRgb(look.rim), (o) => paintOf(o).rim);
  const glow = edge.mul(rim).add(flash).add(accents(rgb, look));
  const emission = ornate ? glow.add(color.mul(0.12)) : glow;
  if (father) {
    m.metalnessNode = active.select(father.metal, m.metalnessNode);
    m.roughnessNode = active.select(father.rough.mul(mix(1, 0.86, GU.uWet)), m.roughnessNode);
    m.emissiveNode = active.select(father.glow.add(flash), emission);
  } else m.emissiveNode = emission;
  return m;
}

function accents(rgb: THREE.Node<'vec3'>, look: FigureLook): THREE.Node<'vec3'> {
  const prop = attribute<'float'>('aPart', 'float').equal(6);
  const anim = attribute<'vec4'>('aAnim', 'vec4');
  const blend = attribute<'vec4'>('aBlend', 'vec4');
  const key = blend.w.floor();
  const live = anim.y.equal(ANIM.die).select(0, 1);
  const pulse = sin(GU.uTime.mul(3).add(anim.w.mul(6)))
    .mul(0.12)
    .add(0.4);
  const red = smoothstep(0.07, 0.32, rgb.r.sub(rgb.g.max(rgb.b).mul(1.75)));
  if (!look.zombie) {
    const frost = key.equal(SOL_STYLE.crossbow).or(key.equal(SOL_STYLE.guardsman));
    const ember = key.equal(SOL_STYLE.firebearer).select(red.mul(2.1), 0);
    const ice = frost.select(smoothstep(0.015, 0.18, rgb.b.sub(rgb.r)), 0);
    return vec3(0.28, 0.72, 1)
      .mul(ice)
      .add(vec3(1, 0.21, 0.015).mul(ember))
      .mul(prop.select(pulse.add(blend.y), 0))
      .add(staffLight(anim, blend))
      .mul(live);
  }
  const phase = fract(anim.z.div(perMaterial(uniform(1), (o) => paintOf(o).rate)).add(anim.w));
  const strike = anim.y
    .equal(ANIM.attack)
    .or(anim.y.greaterThan(ANIM.idle))
    .select(smoothstep(0, 0.19, abs(phase.sub(ZOMBIE.hitAt))).oneMinus(), 0);
  const gold = smoothstep(0.045, 0.3, rgb.r.sub(rgb.b)).mul(smoothstep(0.06, 0.32, rgb.g));
  const purple = smoothstep(0.025, 0.16, rgb.b.sub(rgb.g));
  const green = smoothstep(0.025, 0.18, rgb.g.sub(rgb.r));
  const stain = key
    .equal(8)
    .select(
      vec3(1, 0.58, 0.18).mul(gold).mul(0.55),
      key
        .equal(6)
        .select(
          vec3(0.62, 0.19, 1).mul(purple),
          key
            .equal(4)
            .select(vec3(0.39, 1, 0.07).mul(green), key.equal(7).select(vec3(1, 0.045, 0.008).mul(red), vec3(0))),
        ),
    );
  const sac = key.equal(9).select(gold.mul(smoothstep(1.04, 1.24, positionGeometry.y)), 0);
  return stain
    .add(vec3(0.87, 0.32, 0.032).mul(sac))
    .mul(live)
    .mul(prop.select(1.5, 0.68))
    .mul(pulse.add(strike.mul(1.9)));
}

export async function installFigure(crowd: Crowd, key: PortraitKey, url: string, look: FigureLook): Promise<void> {
  const { scene, animations } = await modelFiles.load(url);
  const mesh = scene.children[0] as THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  const source = mesh.geometry;
  const { map, metalnessMap } = mesh.material;
  if (!map || !metalnessMap || !source.index || !source.hasAttribute('_part') || !mesh.isSkinnedMesh)
    throw Error(`Incomplete figure ${mesh.name}`);
  registerPortrait(key, scene, animations);
  const geo = crowd.geo;
  geo.deleteAttribute('aSkin');
  geo.deleteAttribute('color');
  for (const key of ['position', 'normal', 'uv']) geo.setAttribute(key, source.getAttribute(key));
  geo.setAttribute('aPart', source.getAttribute('_part'));
  geo.deleteAttribute('aPart2');
  for (const key of ['skinIndex', 'skinWeight']) {
    const a = source.getAttribute(key);
    const flat = new Float32Array(4 * a.count);
    for (let i = 0; i < a.count; i++) for (let j = 0; j < 4; j++) flat[4 * i + j] = a.getComponent(i, j);
    geo.setAttribute(key, new THREE.BufferAttribute(flat, 4));
  }
  geo.setIndex(source.index);
  geo.computeBoundingSphere();
  const tex = bakeSkin(scene, mesh.skeleton, animations, look.spider);
  const rim = new THREE.Color(...look.rim);
  crowd.mesh.material = painted({ tex, map, surface: metalnessMap, rim, rate: look.rate ?? 1 }, look);
  mesh.material.dispose();
}

function staffLight(anim: THREE.Node<'vec4'>, blend: THREE.Node<'vec4'>): THREE.Node<'vec3'> {
  const disc = blend.w
    .floor()
    .equal(SOL_STYLE.priest)
    .and(attribute<'float'>('aPart', 'float').equal(6))
    .select(smoothstep(1.5, 1.75, positionGeometry.y), 0);
  const cast = abs(anim.z.sub(0.55)).mul(4).oneMinus().max(0).mul(blend.y);
  return vec3(1.6, 0.91, 0.32).mul(disc).mul(cast.mul(2.55).add(0.24));
}
