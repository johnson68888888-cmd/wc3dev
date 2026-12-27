// One work item per ordinary attacker, one dispatch per family. The view uses the same
// conservative half planes as inView and interpolates both endpoints of the current step.
import { buildKernel, type ComputeKernel, computeArray, computeView } from '@wc3dev/render';
import {
  atomicAdd,
  clamp,
  dot,
  Fn,
  float,
  floor,
  globalId,
  If,
  max,
  min,
  mix,
  Return,
  select,
  uint,
  vec2,
  vec4,
} from 'three/tsl';
import type { Node, StorageBufferNode, WebGPURenderer } from 'three/webgpu';
import { CORPSE_SINK, OVERLAYS, ZOMBIE_VIEW } from '../data/view.ts';
import { ANIM } from '../sim/anim-mode.ts';

type UInt = Node<'uint'>;
type Quad = Node<'vec4'>;
type Vec = Node<'vec2'>;

function ground(p: Vec, n: Node<'float'>, heights: StorageBufferNode<'float'>): Node<'float'> {
  const q = clamp(p.add(n.mul(0.5)), vec2(0), vec2(n));
  const cell = min(floor(q), vec2(n.sub(1)));
  const t = q.sub(cell);
  const line = uint(n).add(uint(1));
  const i = uint(cell.y).mul(line).add(uint(cell.x));
  const row = (j: UInt) => mix(heights.element(j), heights.element(j.add(uint(1))), t.x);
  return mix(row(i), row(i.add(line)), t.y);
}

function body(pos: Quad, anim: Quad, color: Quad, hit: Quad, frame: Quad, style: Quad, h: Node<'float'>) {
  const mt = max(0, anim.y.sub(frame.z));
  const dead = hit.z.equal(-1);
  const late = mt.sub(CORPSE_SINK.after);
  const sink = select(dead, max(0, late).mul(style.z), float(0));
  const flash = float(1).sub(clamp(hit.x.sub(frame.z).div(ZOMBIE_VIEW.flashT), 0, 1));
  const response = select(dead.or(frame.y.lessThan(hit.y)), float(0), flash);
  const rows = [
    vec4(pos.x, h.add(hit.w).sub(sink), pos.y, pos.z).toConst(),
    vec4(pos.w, anim.x, select(anim.x.equal(ANIM.idle), style.y, mt), anim.z).toConst(),
    vec4(color.xyz, anim.w).toConst(),
    vec4(response, style.x, color.w, style.w).toConst(),
  ];
  return { rows, disc: dead.not().or(late.lessThan(0)) };
}

function outputs() {
  return {
    view: computeView(9),
    members: computeArray('vec4').toReadOnly(),
    heights: computeArray('float').toReadOnly(),
    near: computeArray('vec4'),
    far: computeArray('vec4'),
    dense: computeArray('vec4'),
    bars: computeArray('float'),
    discs: computeArray('vec4'),
    draws: computeArray('uint').toAtomic(),
  };
}

type Streams = ReturnType<typeof outputs>;
export type CrowdKernel = ComputeKernel<keyof Streams>;

// drawIndexedIndirect has five words. Only the instance count is shared across lanes.
function claim(s: Streams, command: UInt) {
  return atomicAdd(s.draws.element(command.mul(uint(5)).add(uint(1))), uint(1));
}
function level(s: Streams, key: UInt, dist: Node<'float'>, rows: Quad[]): void {
  const write = (dst: StorageBufferNode<'vec4'>, offset: number) => {
    const base = claim(s, key.add(uint(offset)))
      .mul(uint(4))
      .toConst();
    rows.forEach((v, k) => {
      dst.element(base.add(uint(k))).assign(v);
    });
  };
  If(dist.lessThanEqual(s.view.element(4).w), () => {
    write(s.near, 0);
    claim(s, key.add(uint(1))); // The shadow reads the same rows.
  })
    .ElseIf(dist.greaterThan(s.view.element(5).x), () => {
      write(s.dense, 3);
    })
    .Else(() => {
      write(s.far, 2);
    });
}

export function crowdKernel(renderer: WebGPURenderer, device: GPUDevice): Promise<CrowdKernel> {
  const s = outputs();
  const kernel = Fn(() => {
    const v = s.view;
    const span = v.element(8);
    If(globalId.x.greaterThanEqual(uint(span.y)), () => {
      Return();
    });
    const member = globalId.x.add(uint(span.x)).mul(uint(5));
    const read = (i: number) => s.members.element(member.add(uint(i)));
    const eye = v.element(4);
    const frame = v.element(5);
    const pos = mix(read(0), read(1), frame.y).toConst();
    const p = pos.xy;
    for (let i = 0; i < 4; i++) {
      const plane = v.element(i);
      If(dot(plane.xy, p).add(plane.z).lessThan(-ZOMBIE_VIEW.seen), () => {
        Return();
      });
    }
    const h = ground(p, frame.w, s.heights).toConst();
    const d = p.sub(eye.xz);
    const d2 = dot(d, d).add(eye.y);
    const mark = v.element(7);
    const anim = read(2);
    const hit = read(4);
    const pose = body(pos, anim, read(3), hit, frame, v.element(6), h);
    level(s, uint(mark.w), d2, pose.rows);
    If(hit.z.greaterThanEqual(0), () => {
      const base = claim(s, uint(span.z)).mul(uint(5)).toConst();
      const bar = [p.x, h.add(mark.x.mul(anim.w)), p.y, mark.y, hit.z];
      bar.forEach((n, i) => {
        s.bars.element(base.add(uint(i))).assign(n);
      });
    });
    If(pose.disc, () => {
      s.discs.element(claim(s, uint(span.w))).assign(vec4(p.x, h.add(OVERLAYS.blob.y), p.y, mark.z.mul(anim.w)));
    });
  })().computeKernel([64]);
  return buildKernel(renderer, device, 'crowd visibility and pose', kernel, s);
}
