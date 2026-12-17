// Layered flight feathers bend behind the cape. Shape and cross-sections are baked once, flex comes from the bow.
import { Matrix4 } from 'three/webgpu';
import { GOLD_WING, INK } from '../data/forge-art.ts';
import { FX } from '../fx/particles.ts';
import type { StrokeInk } from '../fx/strike-batch.ts';
import type { ForgePen } from './forge-pen.ts';
import { wingPose } from './wing-pose.ts';

type Plume = (typeof GOLD_WING.flight | typeof GOLD_WING.coverts)[number];
function gild(t: number): StrokeInk {
  function facet(i: number): readonly [number, number, number, number, number] {
    const a = INK.quill[i];
    const b = INK.ivory[i];
    const r = 1 - t;
    return [a[0] * r + b[0] * t, a[1] * r + b[1] * t, a[2] * r + b[2] * t, a[3] * r + b[3] * t, a[4] * r + b[4] * t];
  }
  return [facet(0), facet(1), facet(2), facet(3), facet(4)];
}

function vane(shape: Plume, j: number, primary: boolean) {
  const [x0, y0, x1, y1, z1, arch, w] = shape;
  const n = primary ? 16 : 10;
  const width = w * (primary ? 0.78 : 0.65);
  const xSpan = x1 - x0;
  const z0 = -0.075 - x0 * (primary ? 0.53 : 0.63);
  const profile: { x: number; y: number; z: number; dx: number; dy: number; dz: number; ink: StrokeInk }[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const v = u * (1 - u);
    const x = x0 + xSpan * u;
    const y = y0 + (y1 - y0) * u + 4 * arch * v;
    const z = z0 + (z1 - z0) * u - 0.147 * v;
    const tangent = y1 - y0 + 4 * arch * (1 - 2 * u);
    const r = width * Math.sin(Math.PI * u ** 0.81) ** (primary ? 1.05 : 0.78);
    const span = r / Math.hypot(tangent, xSpan);
    const dx = -span * tangent;
    const dy = span * xSpan;
    const dz = r * (0.32 + u * 0.24);
    const nick = primary && (i === 9 + (j % 3) || i === 13 + (j % 2)) ? 0.167 : 0;
    const tip = u > 0.74 + (j % 3) * 0.066;
    const ink = primary ? gild(u ** (3.3 + (j % 3)) * (0.71 + (j % 2) * 0.28)) : tip ? INK.quill : INK.covert;
    profile.push({
      x: x + dx * nick,
      y: y + dy * nick,
      z: z + dz * nick,
      dx: dx * (1 - nick),
      dy: dy * (1 - nick),
      dz: dz * (1 - nick),
      ink,
    });
  }
  return profile;
}
const plumes = [
  ...GOLD_WING.flight.map((s, i) => vane(s, i, true)),
  ...GOLD_WING.coverts.map((s, i) => vane(s, i, false)),
];

// One loose, tumbling feather per side, with a tapered ivory rachis and a split vane.
function down(p: ForgePen, side: number, k: number): void {
  const t = (p.time * 0.73 + (side > 0 ? 0.36 : 0.86)) % 1;
  const spin = 6.4 * t + side * 1.5;
  const x = side * (0.87 + 0.17 * t + 0.12 * Math.sin(spin));
  const y = -0.117 - 0.84 * t + 0.043 * Math.sin(t * 12.6);
  const z = -0.55 - 0.33 * t + 0.16 * Math.cos(spin);
  const ca = Math.cos(spin);
  const sa = Math.sin(spin);
  const fade = k * Math.sin(Math.PI * t);
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    const b = Math.sin(u * Math.PI);
    const d = (u - 0.5) * 0.165;
    const w = (i === 5 ? 0.011 : 0.024) * b;
    p.row(
      !i,
      x + ca * d + sa * b * 0.027,
      y + sa * d - ca * b * 0.027,
      z + 0.032 * b,
      -sa * w,
      ca * w,
      w * 0.63,
      INK.ivory,
      fade,
    );
  }
}

function shaft(p: ForgePen, profile: ReturnType<typeof vane>, light: number): void {
  for (let i = 0; i < profile.length; i += 2) {
    const a = profile[i];
    const f = i / (profile.length - 1);
    const w = 0.136 * (1 - f * f);
    p.row(
      !i,
      a.x,
      a.y,
      a.z,
      a.dx * w,
      a.dy * w,
      a.dz * w,
      INK.thread,
      light * (0.39 + 0.22 * Math.sin(3 * p.time - f * 6) + 0.39 * p.hit),
    );
  }
}

// Pivot about the shoulder blades. A delayed beat in the flight feathers keeps the inner coverts together.
const hinge = new Matrix4();
export function pinions(p: ForgePen, side: number, k: number): void {
  down(p, side, k);
  const shedding = (Math.floor(p.time * 19) + (side > 0 ? 4 : 0)) % GOLD_WING.flight.length;
  for (let j = 0; j < plumes.length; j++) {
    const profile = plumes[j];
    const flight = j < GOLD_WING.flight.length;
    const phase = p.time * 2.32 + (flight ? j * 0.115 : 0.52);
    // All coverts share the transform set on the first one.
    if (j <= GOLD_WING.flight.length) {
      wingPose(hinge, side, j, phase, p.hit);
      p.pose(hinge);
    }
    const light = k * (0.735 + 0.103 * Math.sin(phase - j) + p.hit * 0.23);
    for (let i = 0; i < profile.length; i++) {
      const a = profile[i];
      p.row(!i, a.x, a.y, a.z, a.dx, a.dy, a.dz, a.ink, light * (0.55 + (0.45 * i) / (profile.length - 1)));
    }
    if (!flight) continue;
    shaft(p, profile, light);
    const tip = profile[profile.length - 1];
    if (j % 3 === 1) p.glint(tip.x, tip.y, tip.z, 0.04, INK.thread, k * (0.5 + 0.5 * Math.sin(phase * 1.67 - j)) ** 4);
    if (p.tick && shedding === j) {
      p.mote(FX.embers, tip.x, tip.y, tip.z, -0.39, 0.54, k * 0.035);
    }
  }
}
