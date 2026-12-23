// Ground that remembers: a terrain-following sheet coloured from a field of marks fixed to world cells.
import { float, positionGeometry, texture, type uniform, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { cornerHeight } from '../world/corner-tex.ts';
import { HEAT_CELL, HEAT_EDGE, type HeatField } from './heat-field.ts';

type V2 = T.Node<'vec2'>;
type V4 = T.Node<'vec4'>;

/** The field's bytes as a wrapped texture: set `needsUpdate` after they change. */
export function fieldMap(field: HeatField): T.DataTexture {
  const map = new T.DataTexture(field.bytes, HEAT_EDGE, HEAT_EDGE, T.RGBAFormat);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = map.minFilter = T.LinearFilter;
  return map;
}

/** heat, char, melt at world point `p`. */
export function fieldAt(map: T.DataTexture, p: V2): V4 {
  return texture(map, p.div(HEAT_EDGE * HEAT_CELL)).level(float(0));
}

/** `span` metres of ground round the whole-metre point `corner`; `ink` gives premultiplied colour at world xz. */
export function groundSheet(
  span: number,
  corner: ReturnType<typeof uniform<'vec2', T.Vector2>>,
  ink: (p: V2) => V4,
): T.Mesh {
  // the field repeats every so many metres: a wider sheet would show its marks a second time
  if (span > HEAT_EDGE * HEAT_CELL) throw Error(`A sheet of ${span} m is wider than the field that inks it`);
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  m.blending = T.CustomBlending;
  m.blendSrc = T.OneFactor;
  m.blendDst = T.OneMinusSrcAlphaFactor;
  m.polygonOffset = true;
  m.polygonOffsetFactor = -3;
  const at = positionGeometry.xz.add(corner);
  m.positionNode = vec3(at.x, cornerHeight(at).add(0.035), at.y);
  m.colorNode = ink(at.toVarying());
  const geo = new T.PlaneGeometry(span, span, span, span).rotateX(-Math.PI / 2);
  const mesh = new T.Mesh(geo, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}
