// The witch's cards as things: thick, round at the corners, the picture on one side and the winged star on the other.
import { snoise, sstep } from '@wc3dev/render';
import { attribute, float, mix, normalGeometry, positionGeometry, select, texture, vec2, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { ART } from '../../data/arcane-lord.ts';
import { GU } from '../../render/uniforms.ts';
import { arcanePiece } from '../files.ts';
import { Lot } from './lot.ts';

/** Width of a card one metre tall. */
export const CARD_WIDE = 0.62;
const ROUND = 0.035;
function board(): T.BufferGeometry {
  const [w, h, r] = [CARD_WIDE / 2, 0.5, ROUND];
  const s = new T.Shape();
  s.moveTo(-w + r, -h);
  s.lineTo(w - r, -h).quadraticCurveTo(w, -h, w, -h + r);
  s.lineTo(w, h - r).quadraticCurveTo(w, h, w - r, h);
  s.lineTo(-w + r, h).quadraticCurveTo(-w, h, -w, h - r);
  s.lineTo(-w, -h + r).quadraticCurveTo(-w, -h, -w + r, -h);
  const geo = new T.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: false, curveSegments: 4 });
  geo.translate(0, 0, -0.009);
  return geo;
}
/** `aLot`: the picture, its light, how much of it is gone, seed. */
export function deckOf(max: number): Lot {
  const { map } = arcanePiece('DECK').mat;
  if (!map) throw Error('The deck has no pictures');
  const lot = attribute<'vec4'>('aLot', 'vec4');
  const p = positionGeometry;
  const face = normalGeometry.z;
  const front = face.greaterThan(0.5);
  const cell = select(front, lot.x, float(ART.back));
  const u = p.x
    .div(CARD_WIDE)
    .mul(select(front, float(1), float(-1)))
    .mul(0.955)
    .add(0.5);
  const v = p.y.negate().mul(0.965).add(0.5);
  const art = texture(map, vec2(cell.mod(3).add(u).div(3), cell.div(3).floor().add(v).div(2))).rgb;
  const side = face.abs().lessThan(0.5);
  const n = snoise(p.mul(vec3(9, 9, 0)).add(lot.w))
    .mul(0.36)
    .add(snoise(p.mul(vec3(30, 30, 0)).add(lot.w)).mul(0.14))
    .add(0.5);
  const left = n.sub(lot.z.mul(1.1).sub(0.05));
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.42, metalness: 0.1 });
  m.maskNode = left.greaterThan(0);
  m.colorNode = select(side, vec3(0.5, 0.46, 0.6), art.mul(0.85));
  const burn = sstep(0.09, 0, left).mul(sstep(0, 0.04, lot.z));
  m.emissiveNode = select(side, vec3(0.55, 0.45, 0.95).mul(0.4), art.mul(mix(float(0.24), float(0.12), GU.uNight)))
    .add(art.mul(art).mul(lot.y).mul(0.5))
    .add(vec3(1.4, 1.1, 2.4).mul(burn));
  return new Lot(board(), m, max);
}
/** Iron links of the chains her trap throws. `aLot`: heat. */
export function chainOf(max: number): Lot {
  const geo = new T.TorusGeometry(0.3, 0.085, 7, 16);
  geo.scale(1, 1.7, 1);
  const heat = attribute<'vec4'>('aLot', 'vec4').x;
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.34, metalness: 0.65 });
  m.colorNode = vec3(0.36, 0.34, 0.46);
  m.emissiveNode = vec3(0.62, 0.3, 1.5).mul(heat);
  return new Lot(geo, m, max);
}
