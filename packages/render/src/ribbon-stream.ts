// Cross sections of a stroke. Send the centre, width vector and colour once. The GPU expands the
// five bands. An independent link table in the spare w component keeps the index buffer immutable.
import { attribute, positionGeometry, select, storage, uint, vec3, vec4 } from 'three/tsl';
import * as T from 'three/webgpu';
import { uploadFirst } from './instance.ts';

export type RibbonColor = readonly [number, number, number];
type Stop = readonly [offset: number, r: number, g: number, b: number, opacity: number];
export type RibbonInk = RibbonColor | readonly [Stop, Stop, Stop, Stop, Stop];

const TAG = -2;
const EMPTY = new Float32Array(0);
const WIDTH = [-1, -0.25, 0, 0.25, 1];
const INTENSITY = [0, 0.79, 1, 0.79, 0];
const LINKS = 24;
export class RibbonStream {
  readonly controls: T.StorageBufferAttribute;
  readonly stops: T.StorageBufferAttribute;
  private rows = 0;
  private links = 0;
  private styles = 0;
  private last?: RibbonInk;
  private readonly max: number;

  constructor(max: number) {
    this.max = max;
    this.controls = new T.StorageBufferAttribute(max * 3, 4);
    this.stops = new T.StorageBufferAttribute(max * 10, 4);
  }

  /** A fixed strip per link. Optional skinned vertices share the draw, their indices preceding the links. */
  layout(
    geo: T.BufferGeometry,
    xyz: Float32Array = EMPTY,
    rgba: Float32Array = EMPTY,
    skin: Float32Array = EMPTY,
    faces: readonly number[] = [],
  ): void {
    const base = this.max * 10;
    const pos = new T.BufferAttribute(new Float32Array(base * 3 + xyz.length), 3);
    const rgb = new T.BufferAttribute(new Float32Array(base * 4 + rgba.length), 4);
    const joints = new T.BufferAttribute(new Float32Array(base * 4 + skin.length), 4);
    const index = new Uint32Array(faces.length + this.max * LINKS);
    pos.array.set(xyz, base * 3);
    rgb.array.set(rgba, base * 4);
    joints.array.set(skin, base * 4);
    for (let i = 0; i < faces.length; i++) index[i] = base + faces[i];
    let k = faces.length;
    for (let i = 0; i < this.max; i++) {
      for (let j = 0; j < 5; j++) {
        const v = i * 10 + j;
        pos.setXYZ(v, i * 3 + 2, 0, j * 2);
        pos.setXYZ(v + 5, i * 3 + 2, 3, j * 2);
        rgb.setXYZW(v, WIDTH[j], INTENSITY[j], j === 2 ? 1 : 0, TAG);
        rgb.setXYZW(v + 5, WIDTH[j], INTENSITY[j], j === 2 ? 1 : 0, TAG);
        if (j === 4) continue;
        index[k++] = v;
        index[k++] = v + 5;
        index[k++] = v + 6;
        index[k++] = v + 6;
        index[k++] = v + 1;
        index[k++] = v;
      }
    }
    geo.setAttribute('position', pos);
    geo.setAttribute('color', rgb);
    geo.setAttribute('joints', joints);
    geo.setIndex(new T.BufferAttribute(index, 1));
  }

  private profile(ink: Exclude<RibbonInk, RibbonColor>): number {
    if (ink === this.last) return (this.styles - 1) * 10;
    this.last = ink;
    const start = this.styles++ * 10;
    let i = start;
    for (const band of ink) {
      this.stops.setXYZW(i++, band[1], band[2], band[3], band[4]);
      this.stops.setX(i++, band[0]);
    }
    return start;
  }

  point(
    first: boolean,
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    ink: RibbonInk,
    alpha: number,
  ): void {
    if (this.rows >= this.max) return;
    const p = this.controls;
    const base = this.rows++ * 3;
    p.setXYZW(base, x, y, z, alpha);
    p.setXYZW(base + 1, dx, dy, dz, ink.length === 5 ? this.profile(ink) : -1);
    // Only links write w. Never overwrite another link when filling the other three components.
    if (ink.length === 3) p.setXYZ(base + 2, ink[0], ink[1], ink[2]);
    if (!first && base > 0) p.setW(this.links++ * 3 + 2, base - 3);
  }

  /** Return the number of dynamic indices. A lone start must not leak into the next frame. */
  flush(): number {
    const count = this.links * LINKS;
    if (count) {
      uploadFirst(this.controls, this.rows * 12);
      uploadFirst(this.stops, this.styles * 40);
    }
    this.rows = this.links = this.styles = 0;
    this.last = undefined;
    return count;
  }

  /** Other vertices sharing the draw retain their original position and colour. */
  vertex(): { position: T.Node<'vec3'>; color: T.Node<'vec4'> } {
    const rows = storage(this.controls, 'vec4').toReadOnly();
    const stops = storage(this.stops, 'vec4').toReadOnly();
    const ink = attribute('color', 'vec4');
    const active = ink.w.equal(TAG);
    const address = select(active, positionGeometry, vec3(0));
    const start = uint(rows.element(uint(address.x)).w.add(address.y));
    const centre = rows.element(start);
    const axis = rows.element(start.add(uint(1)));
    const custom = axis.w.greaterThanEqual(0);
    const style = uint(axis.w.max(0).add(address.z));
    const scale = select(custom, stops.element(style.add(uint(1))).x, ink.x);
    const p = centre.xyz.add(axis.xyz.mul(scale));
    const rgb = rows.element(start.add(uint(2))).rgb.add(vec3(1.55, 1.15, 0.85).mul(ink.z));
    const tone = select(custom, stops.element(style), vec4(rgb, ink.y));
    const color = vec4(tone.rgb, tone.w.mul(centre.w).min(1));
    return { position: select(active, p, positionGeometry), color: select(active, color, ink) };
  }
}
