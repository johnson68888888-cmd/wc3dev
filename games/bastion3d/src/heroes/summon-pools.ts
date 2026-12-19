// Meshes of the frost knight's summoning effects (summon-fx.ts fires them): rune circles, light walls, the sky gate,
// beams, lightning and frost. No model is needed, so their shader, one of the slowest, compiles early
// (shaders-early.ts).
import { FxInstances } from '@wc3dev/render';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { scene } from '../render/render.ts';
import { discGeo, pillarGeo } from './skill-mats.ts';
import { SPELL } from './spell-mats.ts';

const easeOut = (k: number): number => 1 - (1 - Math.min(1, k)) ** 3;

const spread = (t: number, k: Float32Array): void => {
  k[0] = k[2] = 0.3 + 0.7 * easeOut(t / 0.14);
};
const tear = (t: number, k: Float32Array): void => {
  const open = easeOut(t / 0.13);
  const shut = Math.min(1, (1 - t) / 0.16);
  k[0] = k[2] = Math.max(0.01, open * shut * shut);
};

/** Sideways offsets of a lightning bolt along its length. */
const ZIG = [0, 0.16, -0.2, 0.07, 0.24, -0.13, -0.05, 0.18, -0.1, 0.04, 0];
/** One ribbon of a bolt along +z (0..1); u runs across it. */
function ribbon(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(0.24, 1, 1, ZIG.length - 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + ZIG[i >> 1]);
  return g;
}
const boltGeo = (): THREE.BufferGeometry => mergeGeometries([ribbon(), ribbon().rotateZ(Math.PI / 2)]);

/** Rune circles on the ground. */
export const summonCircles = new FxInstances(discGeo(), SPELL.circle, 16, spread);
/** Rings of light climbing up. */
export const summonWalls = new FxInstances(pillarGeo(), SPELL.wall, 24);
/** The sky gate the Frost Wyrm comes out of. */
export const summonGates = new FxInstances(discGeo(), SPELL.gate, 2, tear);
/** Light falling on a spot. */
export const summonBeams = new FxInstances(pillarGeo(), SPELL.beam, 12);
/** Lightning from the gate. */
export const summonBolts = new FxInstances(boltGeo(), SPELL.bolt, 16);
/** Patches of frost on the ground. */
export const summonFrosts = new FxInstances(discGeo(), SPELL.frost, 48);
/** All of them, drawn in this order. */
export const summonPools = [summonFrosts, summonCircles, summonWalls, summonGates, summonBeams, summonBolts];
for (let i = 0; i < summonPools.length; i++) {
  summonPools[i].mesh.renderOrder = 2 + i * 0.1;
  scene.add(summonPools[i].mesh);
}
