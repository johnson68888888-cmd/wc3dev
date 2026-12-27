// Terrain bounds and the WebGPU kernel that emits indices for visible blocks.
import {
  atomicAdd,
  dot,
  Fn,
  If,
  localId,
  max,
  min,
  Return,
  uint,
  uvec2,
  vec2,
  vec3,
  workgroupArray,
  workgroupBarrier,
  workgroupId,
} from 'three/tsl';
import type { Node, WebGPURenderer } from 'three/webgpu';
import { buildKernel, type ComputeKernel, computeArray, computeView } from './compute-kernel.ts';

// Cull whole blocks before index fetch. The last tile can be short on either axis. Every cell has one owner,
// but the vertices on its far edges are included in BOTH bounds so a peak or cliff cannot disappear.
export const BLOCK = 8;
export function tileBounds(xyz: ArrayLike<number>, side: number): Float32Array<ArrayBuffer> {
  const n = Math.ceil((side - 1) / BLOCK);
  const boxes = new Float32Array(n * n * 8);
  let o = 0;
  for (let y = 0; y < side - 1; y += BLOCK) {
    for (let x = 0; x < side - 1; x += BLOCK) {
      const right = Math.min(side - 1, x + BLOCK);
      const top = Math.min(side - 1, y + BLOCK);
      let lo = Number.POSITIVE_INFINITY;
      let hi = Number.NEGATIVE_INFINITY;
      for (let j = y; j <= top; j++) {
        for (let i = (j * side + x) * 3 + 1, last = (j * side + right) * 3 + 1; i <= last; i += 3) {
          lo = Math.min(lo, xyz[i]);
          hi = Math.max(hi, xyz[i]);
        }
      }
      const start = (y * side + x) * 3;
      const end = (top * side + right) * 3;
      boxes[o] = xyz[start];
      boxes[o + 1] = lo;
      boxes[o + 2] = xyz[start + 2];
      boxes[o + 4] = xyz[end];
      boxes[o + 5] = hi;
      boxes[o + 6] = xyz[end + 2];
      o += 8;
    }
  }
  return boxes;
}

// One workgroup per block, one atomic per surviving block. Keep the winding and diagonal of gridIndex.
export type TerrainKernel = ComputeKernel<'view' | 'boxes' | 'draw' | 'indices'>;
export function terrainKernel(renderer: WebGPURenderer, device: GPUDevice): Promise<TerrainKernel> {
  const view = computeView(7);
  const boxes = computeArray('vec4').toReadOnly();
  const draw = computeArray('uint').toAtomic();
  const indices = computeArray('uint');
  const kernel = Fn(() => {
    const skip = uint(0xffffffff);
    const first = (workgroupArray('uint', 1) as unknown as { element(i: number): Node<'uint'> }).element(0);
    const dims = view.element(6);
    const side = uint(dims.x);
    const origin = workgroupId.xy.mul(uint(BLOCK));
    const span = uvec2(min(vec2(BLOCK), vec2(dims.x.sub(1)).sub(vec2(origin))));
    const cells = span.x.mul(span.y);
    const lane = localId.x;
    If(lane.equal(uint(0)), () => {
      first.assign(skip);
      const base = workgroupId.y.mul(uint(dims.y)).add(workgroupId.x).mul(uint(2));
      const lo = boxes.element(base).xyz;
      const hi = boxes.element(base.add(uint(1))).xyz;
      const visible = (i: number) => {
        const plane = view.element(i);
        const corner = max(lo.mul(plane.xyz), hi.mul(plane.xyz));
        return dot(corner, vec3(1)).add(plane.w).greaterThanEqual(-0.01);
      };
      let inside = visible(0);
      for (let i = 1; i < 6; i++) inside = inside.and(visible(i));
      If(inside, () => {
        first.assign(atomicAdd(draw.element(0), cells.mul(uint(6))));
      });
    });
    workgroupBarrier();
    If(first.equal(skip).or(lane.greaterThanEqual(cells)), () => {
      Return();
    });
    const cell = origin.add(uvec2(lane.mod(span.x), lane.div(span.x)));
    const a = cell.y.mul(side).add(cell.x);
    const out = first.add(lane.mul(uint(6)));
    const b = a.add(side);
    const c = a.add(uint(1));
    [a, b, c, c, b, b.add(uint(1))].forEach((v, i) => {
      indices.element(out.add(uint(i))).assign(v);
    });
  })().computeKernel([BLOCK * BLOCK]);
  return buildKernel(renderer, device, 'terrain visibility', kernel, { view, boxes, draw, indices });
}
