// Alpha-card patterns (TSL, h = alpha): fir branch needles, grass blades, blood splat.

import { type Pattern, tileFbm, tileHash, tileVoronoi } from '@wc3dev/render';
import {
  abs,
  clamp,
  dot,
  Fn,
  float,
  floor,
  fract,
  If,
  length,
  max,
  mix,
  sign,
  smoothstep,
  step,
  vec2,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';

type F = Node<'float'>;
type V2 = Node<'vec2'>;

/** CPU copy of hash1 for build-time constants (blade layout). */
function hash1Js(x: number, y: number): number {
  let px = (((x * 123.34) % 1) + 1) % 1;
  let py = (((y * 456.21) % 1) + 1) % 1;
  const d = px * (px + 45.32) + py * (py + 45.32);
  px += d;
  py += d;
  return (px * py) % 1;
}

/** One row of needles at angle `ang`, spacing `sp`; returns [alpha, tip shade]. */
function needleRow(u: F, s: F, width: F, k: number): [F, F] {
  const ang = 0.85 + 0.22 * k;
  const sp = 0.012 + 0.003 * k;
  const av = abs(s);
  const u0 = u.sub(av.div(Math.tan(ang))).add(k * 0.0057);
  const id = floor(u0.div(sp));
  const f = fract(u0.div(sp));
  const jitter = tileHash(vec2(id, sign(s).add(k)));
  const dperp = abs(f.sub(0.5)).mul(sp * Math.sin(ang));
  const along = av.div(Math.sin(ang));
  const len = width.mul(jitter.mul(0.5).add(0.75));
  const rel = along.div(max(len, 1e-3));
  const th = rel.mul(-0.5).add(1).mul(0.0042);
  const nd = smoothstep(th.mul(0.6), th, dperp).oneMinus().mul(step(along, len)).mul(step(0, u0)).mul(step(u0, 1));
  return [nd, nd.mul(smoothstep(0.4, 1, rel))];
}

const needles: Pattern = (uv: V2) => {
  const u = uv.x;
  const s = uv.y.sub(0.5);
  const av = abs(s);
  const taper = smoothstep(0.55, 1, u)
    .oneMinus()
    .mul(smoothstep(0, 0.08, u));
  const width = u.mul(-0.6).add(1).mul(taper).mul(0.46).add(0.02);
  let a: F = float(0);
  let tipc: F = float(0);
  for (let k = 0; k < 3; k++) {
    const [nd, tip] = needleRow(u, s, width, k);
    a = max(a, nd);
    tipc = max(tipc, tip);
  }
  const fill = smoothstep(width.mul(0.45), width.mul(0.8), av).oneMinus().mul(taper);
  a = max(a, fill.mul(0.75));
  const stem = smoothstep(0.006, 0.01, av).oneMinus().mul(step(u, 0.96));
  let tw: F = float(0);
  for (let k = 0; k < 4; k++) {
    const d = vec2(u.sub(0.18 + 0.2 * k), s.mul((k % 2) * 2 - 1));
    const t = clamp(dot(d, vec2(0.6, 0.8)), 0, 0.25);
    tw = max(tw, smoothstep(0.003, 0.006, length(d.sub(vec2(0.6, 0.8).mul(t)))).oneMinus());
  }
  const n = tileFbm(uv.mul(vec2(8, 4)), vec2(8, 4), 3);
  let alb = mix(vec3(0.045, 0.08, 0.04), vec3(0.15, 0.24, 0.09), tipc.mul(0.9).add(u.mul(0.25))).mul(
    n.mul(0.3).add(0.85),
  );
  alb = mix(alb, vec3(0.1, 0.06, 0.035), max(stem, tw.mul(0.8)));
  return { alb, h: max(a.mul(taper), max(stem, tw)), r: float(0.8) };
};

const bladesFn = Fn(([uv]: [V2]) => {
  const a = float(0).toVar();
  const tip = float(0).toVar();
  for (let k = 0; k < 14; k++) {
    const x0 = 0.06 + 0.88 * hash1Js(k, 1);
    const hgt = 0.45 + 0.55 * hash1Js(k, 2);
    const lean = (hash1Js(k, 3) - 0.5) * 0.35;
    const t = uv.y.div(hgt);
    const w = t.oneMinus().mul(0.022).add(1e-5);
    const d = abs(uv.x.sub(t.mul(t).mul(lean).add(x0)));
    const m = smoothstep(w.mul(0.7), w, d).oneMinus().mul(step(t, 1));
    If(m.greaterThan(a), () => {
      a.assign(m);
      tip.assign(t);
    });
  }
  return vec2(a, tip);
});

const blades: Pattern = (uv: V2) => {
  const at = bladesFn(uv);
  return { alb: mix(vec3(0.03, 0.045, 0.015), vec3(0.2, 0.22, 0.08), at.y), h: at.x, r: float(0.9) };
};

const blood: Pattern = (uv: V2) => {
  const d = length(uv.sub(0.5));
  const n = tileFbm(uv.mul(6), 6, 4);
  const body = smoothstep(n.mul(0.12).add(0.2), n.mul(0.12).add(0.26), d).oneMinus();
  const v = tileVoronoi(uv.mul(14), vec2(14));
  const drops = smoothstep(0.06, 0.12, v.x)
    .oneMinus()
    .mul(step(0.7, v.z))
    .mul(smoothstep(0.3, 0.48, d).oneMinus());
  return { alb: vec3(0.12, 0.02, 0.012).mul(n.mul(0.5).add(0.7)), h: max(body, drops), r: float(0.3) };
};

export const ALPHA_PATTERNS = { needles, blades, blood } as const;
