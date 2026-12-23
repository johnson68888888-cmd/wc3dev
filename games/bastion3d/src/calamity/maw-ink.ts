// What the matriarch does to the ground: the throat it opens into, seams that crack ahead of it, holes and acid.
import { fbm, snoise, sstep } from '@wc3dev/render';
import {
  atan,
  attribute,
  cameraPosition,
  Discard,
  dot,
  Fn,
  float,
  fract,
  length,
  mix,
  positionWorld,
  sin,
  smoothstep,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { groundSheet } from '../fx/ground-sheet.ts';
import { GU } from '../render/uniforms.ts';
import type { Dial } from '../sky/cosmos-ink.ts';
import { floorHeight } from './lens-ink.ts';
import { PETALS } from './petals.ts';

type F = T.Node<'float'>;
type V2 = T.Node<'vec2'>;
/** 1 under `lo`, 0 over `hi`. */
const under = (hi: F, lo: F, x: F): F => smoothstep(lo, hi, x).oneMinus();
const SLICE = (Math.PI * 2) / PETALS;

/** Three rings of teeth, each leaning in over the next. x: how much of a tooth is here, y: its light, round across and
 *  dark at the root. */
function tier(around: F, h: F, level: number, many: number, tall: number): V2 {
  const w = around.mul(many / (Math.PI * 2)).add(level * 0.37);
  const own = sin(w.floor().mul(12.98).add(level)).mul(43758.5).fract();
  const u = h.div(own.mul(0.6).add(0.7).mul(tall)).clamp(0, 1);
  const lean = own.sub(0.5).mul(0.5).mul(u);
  const side = fract(w).sub(0.5).add(lean).mul(2);
  const wide = u.oneMinus().pow(0.7).mul(0.62);
  const body = under(wide, wide.sub(0.1), side.abs())
    .mul(smoothstep(0, 0.05, h))
    .mul(smoothstep(1, 0.98, u));
  const round = side.div(wide.max(0.02)).add(0.3).pow(2).mul(0.8).oneMinus().clamp(0.12, 1);
  return vec2(body, round.mul(u.mul(0.75).add(0.25)));
}
/** Metres the line of sight goes on down a round shaft of radius `mouth` before it meets the wall, and where. */
function sightline(q: V2, mouth: F, depth: F): { down: F; hit: V2 } {
  const eye = positionWorld.sub(cameraPosition).normalize();
  const slip = eye.xz.div(eye.y.abs().max(0.3));
  const a = dot(slip, slip).max(0.001);
  const b = dot(q, slip);
  const c = dot(q, q).sub(mouth.pow(2)).min(0);
  const reach = b
    .negate()
    .add(b.mul(b).sub(a.mul(c)).max(0).sqrt())
    .div(a);
  const down = reach.min(depth);
  return { down, hit: q.add(slip.mul(down)) };
}
/** The wall of the throat: earth at the lip, then folds of wet flesh that work downwards, and teeth. */
function gullet(q: V2, mouth: F, light: F, beat: Dial, time: F): T.Node<'vec3'> {
  const { down, hit } = sightline(q, mouth, beat.x);
  const around = atan(hit.x, hit.y);
  const deep = down.div(beat.x);
  const swell = down
    .mul(3.4)
    .add(time.mul(5))
    .add(snoise(vec3(hit.mul(0.7), down)).mul(0.8));
  const fold = sin(swell).mul(0.5).add(0.5);
  const grit = snoise(vec3(hit.mul(2.3), down.mul(2)))
    .mul(0.5)
    .add(0.5);
  const flesh = mix(vec3(0.012, 0.001, 0.002), vec3(0.07, 0.006, 0.006), fold.mul(0.75).add(grit.mul(0.25)));
  const soil = mix(vec3(0.05, 0.032, 0.02), vec3(0.16, 0.11, 0.07), grit);
  const wall = mix(soil, flesh, smoothstep(0.5, 1.3, down));
  const drawn = beat.y.mul(0.5);
  const ring = (level: number, many: number, tall: number) =>
    tier(around, down.sub(level).add(drawn), level, many, tall);
  const rows = [ring(1.1, 23, 1.5), ring(2.9, 17, 1.7), ring(5, 13, 1.8)] as const;
  const teeth = rows[0].x.max(rows[1].x).max(rows[2].x);
  const gleam = mix(mix(rows[2].y, rows[1].y, rows[1].x), rows[0].y, rows[0].x);
  const lit = float(1.05).sub(deep.pow(0.7)).mul(light.mul(0.7).add(0.45));
  const bone = vec3(0.11, 0.08, 0.05).mul(grit.mul(0.5).add(0.5)).mul(gleam);
  const glow = vec3(0.06, 0.003, 0.001)
    .mul(deep.mul(deep.oneMinus()).mul(4).pow(2))
    .mul(fold.mul(0.7).add(0.3))
    .mul(light);
  const wet = fold
    .pow(9)
    .mul(0.05)
    .mul(smoothstep(0.8, 1.6, down))
    .mul(lit);
  return mix(wall, bone, teeth.mul(0.92)).mul(lit).add(glow).add(wet);
}
/** Five seams from the centre, and the rim that joins their ends. `line`: the crack, `warm`: the ground beside it. */
function seamsOf(far: F, turn: F, jag: F, at: Dial, ran: F): { line: F; warm: F; heart: F } {
  const slice = fract(turn.div(SLICE).add(0.5)).sub(0.5).mul(SLICE);
  const seam = sin(slice).mul(far).add(jag.mul(0.9)).abs();
  const run = smoothstep(0, 0.6, ran.mul(at.z.mul(1.25)).sub(far));
  const rim = far.sub(at.z).add(jag).abs();
  const round = smoothstep(0.75, 1, ran).mul(smoothstep(-0.2, 0.4, ran.sub(0.75).mul(4).sub(slice.abs())));
  const gap = float(0.34).mul(ran);
  const line = under(gap, gap.mul(0.35), seam)
    .mul(run)
    .mul(under(at.z.add(0.3), at.z.sub(0.3), far))
    .max(under(gap, gap.mul(0.35), rim).mul(round));
  const warm = under(gap.mul(3.4), float(0), seam.min(rim.add(round.oneMinus().mul(9)))).mul(run);
  return { line, warm, heart: under(gap.mul(0.4), float(0), seam) };
}
/** `at`: x, z, radius, yaw. `life`: x how far the throat is open 0..1, y how far the seams have run 0..1, z what is
 * left
 *  to see of them, w its light. `beat`: x the depth in metres, y how tight the rings are drawn 0..1. */
export function gulletFloor(
  at: Dial,
  life: Dial,
  beat: Dial,
  corner: Parameters<typeof groundSheet>[1],
  time: F,
): T.Mesh {
  return groundSheet(
    34,
    corner,
    (p) =>
      Fn(() => {
        const q = p.sub(at.xy);
        const far = length(q);
        const jag = snoise(vec3(p.mul(1.1), 3))
          .mul(0.3)
          .add(snoise(vec3(p.mul(3.1), 5)).mul(0.1));
        const { line, warm, heart } = seamsOf(far, atan(q.x, q.y).sub(at.w), jag, at, life.y);
        const mouth = at.z.mul(life.x).mul(jag.mul(0.12).add(0.985));
        const inside = smoothstep(0, 0.12, mouth.sub(far));
        Discard(inside.add(line).add(warm).mul(life.z).lessThan(0.004));
        const crack = vec3(0.012, 0.006, 0.004).add(vec3(0.15, 0.01, 0.0025).mul(heart).mul(life.w));
        const ink = mix(crack.mul(line), gullet(q, mouth, life.w, beat, time), inside);
        const cover = inside.max(line).max(warm.mul(0.45)).mul(life.z);
        return vec4(ink.mul(life.z), cover);
      })(),
    floorHeight,
  );
}
function lying(color: T.Node<'vec4'>): T.MeshBasicNodeMaterial {
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, fog: false });
  m.blending = T.CustomBlending;
  m.blendSrc = T.OneFactor;
  m.blendDst = T.OneMinusSrcAlphaFactor;
  m.forceSinglePass = true;
  m.polygonOffset = true;
  m.polygonOffsetFactor = -4;
  m.colorNode = color;
  return m;
}
const piece = () => attribute<'vec2'>('aSeed', 'vec2');
/** A hole she went in by or came out of: loose earth round it, black inside. Age 0..1. */
export function holeInk(): T.MeshBasicNodeMaterial {
  return lying(
    Fn(() => {
      const { x: seed, y: age } = piece();
      const p = uv().mul(2).sub(1);
      const n = snoise(vec3(p.mul(2.2), seed))
        .mul(0.12)
        .add(snoise(vec3(p.mul(6), seed)).mul(0.05));
      const r = length(p).add(n);
      const wide = smoothstep(0, 0.06, age).mul(sstep(1, 0.75, age));
      const pit = sstep(0.5, 0.36, r.div(wide.max(0.01)));
      const spoil = sstep(0.95, 0.5, r)
        .mul(smoothstep(0, 0.05, age))
        .mul(sstep(1, 0.6, age));
      const earth = mix(vec3(0.07, 0.045, 0.028), vec3(0.19, 0.135, 0.085), n.mul(3).add(0.5).clamp(0, 1));
      const cover = spoil.mul(0.85).max(pit);
      return vec4(
        mix(earth, vec3(0.008, 0.005, 0.004), pit)
          .mul(GU.uNight.mul(-0.75).add(1))
          .mul(cover),
        cover,
      );
    })(),
  );
}
/** A pool that eats the ground: thick yellow bile with blisters that rise and burst. Age 0..1. */
export function poolInk(time: F): T.MeshBasicNodeMaterial {
  return lying(
    Fn(() => {
      const { x: seed, y: age } = piece();
      const p = uv().mul(2).sub(1);
      const n = snoise(vec3(p.mul(1.9), seed))
        .mul(0.16)
        .add(snoise(vec3(p.mul(5), seed)).mul(0.06));
      const d = float(0.86)
        .mul(smoothstep(0, 0.05, age).mul(0.5).add(0.5))
        .sub(length(p).add(n));
      const dry = smoothstep(0.72, 1, age);
      const cover = smoothstep(0, 0.05, d.sub(dry.mul(0.5)));
      const flow = fbm(vec3(p.mul(2.4).add(vec2(0, time.mul(0.18))), seed.add(time.mul(0.22))));
      const cell = p.mul(5.5);
      const own = sin(dot(cell.floor(), vec2(12.98, 78.2)).add(seed))
        .mul(43758.5)
        .fract();
      const life = fract(time.mul(own.mul(0.7).add(0.6)).add(own.mul(9)));
      const blister = length(cell.fract().sub(0.5)).sub(life.mul(0.34));
      const ring = sstep(0.09, 0, blister.abs())
        .mul(sstep(1, 0.7, life))
        .mul(smoothstep(0.35, 0.6, own));
      const deep = mix(vec3(0.012, 0.014, 0.002), vec3(0.085, 0.078, 0.01), flow.mul(0.5).add(0.5));
      const rim = sstep(0.14, 0, d);
      const ink = deep.add(vec3(0.2, 0.18, 0.04).mul(ring.mul(0.7))).add(vec3(0.09, 0.085, 0.014).mul(rim.mul(0.6)));
      const scorch = smoothstep(-0.16, 0, d)
        .mul(sstep(1, 0.85, age))
        .mul(0.75);
      return vec4(ink.mul(cover), cover.mul(0.94).max(scorch));
    })(),
  );
}
