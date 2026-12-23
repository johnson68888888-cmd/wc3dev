// Turns a modelled piece the way it is used: stood up, faced, measured to one metre, and cut.
import * as T from 'three/webgpu';

export interface Cut {
  /**
   * Which way it looks and where its top is, as modelled; it is turned to +z and +y and measured by its longest side.
   */
  readonly faces?: readonly [look: readonly number[], top: readonly number[]];
  /** What of it stays: by the middle of a triangle. */
  readonly keep?: (x: number, y: number, z: number) => boolean;
}
export const UP: T.Vector3 = new T.Vector3(0, 1, 0);

/** A turned piece is cut by its own axes, a standing one as it was modelled. */
export function shape(geo: T.BufferGeometry, faces: Cut['faces'], keep: Cut['keep']): void {
  if (faces) turned(geo, faces);
  if (keep) cut(geo, keep);
  if (!faces) tall(geo);
}
const spanOf = (geo: T.BufferGeometry): T.Vector3 => {
  geo.computeBoundingBox();
  return geo.boundingBox?.getSize(new T.Vector3()) ?? new T.Vector3(1, 1, 1);
};
function turned(geo: T.BufferGeometry, [look, top]: NonNullable<Cut['faces']>): void {
  const f = new T.Vector3(...look).normalize();
  const side = new T.Vector3(...top).cross(f).normalize();
  const m = new T.Matrix4().makeBasis(side, f.clone().cross(side), f);
  geo.applyQuaternion(new T.Quaternion().setFromRotationMatrix(m).invert());
  geo.center();
  const { x, y, z } = spanOf(geo);
  geo.scale(1 / Math.max(x, y, z), 1 / Math.max(x, y, z), 1 / Math.max(x, y, z));
}
function tall(geo: T.BufferGeometry): void {
  const { x, y, z } = spanOf(geo);
  if (Math.max(x, z) > y * 1.3) upright(geo);
  const long = spanOf(geo).y;
  geo.scale(1 / long, 1 / long, 1 / long);
}
/** Drops the triangles whose middle is not to be kept. */
function cut(geo: T.BufferGeometry, keep: NonNullable<Cut['keep']>): void {
  const [ix, at] = [geo.index, geo.attributes.position];
  if (!ix) return;
  const left: number[] = [];
  const v = new T.Vector3();
  const mid = new T.Vector3();
  for (let i = 0; i < ix.count; i += 3) {
    const tri = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
    mid.set(0, 0, 0);
    for (const k of tri) mid.add(v.fromBufferAttribute(at, k));
    if (keep(mid.x / 3, mid.y / 3, mid.z / 3)) left.push(...tri);
  }
  geo.setIndex(left);
}
/** Turns a blade modelled aslant: the line between its two ends becomes the way up, the higher end on top. */
export function upright(geo: T.BufferGeometry): void {
  const at = geo.attributes.position;
  const far = (from: T.Vector3): T.Vector3 => {
    const [best, v] = [from.clone(), new T.Vector3()];
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i);
      if (v.distanceToSquared(from) > best.distanceToSquared(from)) best.copy(v);
    }
    return best;
  };
  const a = far(new T.Vector3());
  const b = far(a);
  const line = a.y > b.y ? a.sub(b) : b.sub(a);
  geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, line.normalize()).invert());
  geo.center();
}
