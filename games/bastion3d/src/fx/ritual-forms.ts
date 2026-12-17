// Faceted volcanic stone, spectral blades and iron pavises share the same lit, veined material.
import { type FxIn, fbm } from '@wc3dev/render';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  abs,
  dot,
  exp,
  mix,
  normalView,
  positionGeometry,
  positionViewDirection,
  pow,
  sin,
  smoothstep,
  step,
  vec3,
} from 'three/tsl';
import * as T from 'three/webgpu';

function polish(
  m: T.MeshStandardNodeMaterial,
  seed: FxIn['seed'],
  t: FxIn['t'],
  surface: T.Node<'vec3'>,
  glow: T.Node<'vec3'>,
): void {
  const silver = step(9.5, seed);
  const stripe = positionGeometry.z;
  const gilt = smoothstep(-0.22, -0.21, stripe)
    .sub(smoothstep(-0.175, -0.17, stripe))
    .add(smoothstep(-0.42, -0.41, stripe).oneMinus());
  const gilding = mix(vec3(0.65, 0.78, 0.91), vec3(1, 0.48, 0.064), gilt);
  const rim = abs(dot(normalView, positionViewDirection)).oneMinus().saturate().pow(2.1);
  const reflection = exp(abs(normalView.y.sub(0.4)).mul(-10)).add(rim.mul(0.59));
  // Keep arrows and ice on the same lit pipeline as other relics. Their seed bands start at 12 and 16.
  const frost = step(11.5, seed);
  const arrow = step(15.5, seed);
  const p = positionGeometry;
  const steel = mix(vec3(0.37, 0.119, 0.025), vec3(1, 0.76, 0.37), abs(p.x).mul(8).saturate());
  const stripeLight = exp(abs(p.z.sub(0.74)).mul(-29)).add(exp(abs(p.x).mul(-48)));
  const ice = mix(vec3(0.002, 0.01, 0.068), vec3(0.01, 0.166, 0.48), p.y.saturate());
  const sparkle = exp(normalView.x.add(normalView.y.mul(0.45)).sub(0.12).abs().mul(-12));
  const edge = exp(abs(p.y.sub(1)).mul(-11))
    .add(rim.mul(0.71))
    .add(sparkle.mul(0.34));
  const snow = ice
    .mul(1.3)
    .add(vec3(0.37, 0.91, 1.75).mul(edge))
    .add(glow.mul(0.09));
  const ember = steel.mul(stripeLight.mul(1.68).add(0.13));
  m.colorNode = mix(mix(surface, gilding, silver), mix(ice, steel, arrow), frost);
  m.emissiveNode = mix(
    mix(glow, gilding.mul(reflection.mul(1.95).add(0.095)), silver),
    mix(snow, ember, arrow).mul(t),
    frost,
  );
  m.metalnessNode = silver.mul(0.42).add(0.45).sub(frost.sub(arrow).mul(0.35));
  m.roughnessNode = silver.mul(-0.15).add(0.34);
}

export function relicSurface({ t, seed }: FxIn): T.MeshStandardNodeMaterial {
  const m = new T.MeshStandardNodeMaterial();
  const p = positionGeometry;
  const n = fbm(p.mul(4.5).add(seed.mul(1.35)));
  const fres = pow(abs(dot(positionViewDirection, normalView)).oneMinus().saturate(), 2.2);
  const split = exp(abs(n.add(p.y.mul(0.13))).mul(-33));
  const hot = smoothstep(0.54, 1.19, p.y);
  const glass = mix(vec3(3.6, 0.36, 0.033), vec3(0.96, 0.21, 3.1), step(0.5, seed));
  const metal = mix(vec3(2.7, 1.34, 0.21), vec3(0.35, 1.24, 2.7), step(4.5, seed));
  const steel = step(1.5, seed);
  const bone = step(6.5, seed);
  const color = mix(
    mix(mix(glass, metal, steel), vec3(0.15, 0.76, 2.14), step(5.5, seed)),
    vec3(2.19, 0.046, 0.045),
    bone,
  );
  const lum = fres.mul(0.22).add(split.mul(0.44)).add(hot.mul(0.49)).add(0.013);
  const edge = exp(abs(p.x).mul(-71)).add(hot.mul(0.43)).add(fres.mul(0.21)).add(0.083);
  const chevron = exp(abs(p.y.sub(0.29).sub(abs(p.x).mul(0.97))).mul(-48));
  const crest = exp(
    abs(
      abs(p.x)
        .add(abs(p.y.sub(0.66)).mul(0.63))
        .sub(0.135),
    ).mul(-64),
  );
  const bevel = exp(abs(p.x).sub(0.324).abs().mul(-65));
  const studs = exp(abs(abs(p.x).sub(0.269)).mul(-90)).mul(pow(abs(sin(p.y.mul(28))), 8));
  const sigil = edge.mul(0.25).add(crest).add(chevron.mul(0.64)).add(bevel.mul(0.39)).add(studs);
  const weapon = steel.mul(step(seed, 5.5));
  const surface = mix(mix(vec3(0.069, 0.044, 0.061), vec3(0.24, 0.16, 0.1), weapon), vec3(0.79, 0.59, 0.414), bone).mul(
    n.mul(0.6).add(0.83),
  );
  const lit = color.mul(mix(lum, mix(edge, sigil, step(4.5, seed)), weapon)).mul(t);
  const aureate = step(8.5, seed);
  const shine = split.mul(0.62).add(fres.mul(0.47)).add(hot.mul(0.71));
  polish(
    m,
    seed,
    t,
    mix(surface, vec3(0.33, 0.15, 0.024), aureate),
    mix(lit, vec3(1.44, 0.76, 0.21).mul(shine).mul(t), aureate),
  );
  return m;
}

/** Staggered rings prevent a row of spires looking like a regular cone fan. */
export function basalt(): T.BufferGeometry {
  const g = new T.CylinderGeometry(0.22, 1, 1, 7, 3, false).translate(0, 0.5, 0);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const j = Math.sin(x * 4.3 + z * 6.5 + y * 9);
    const r = 0.83 + 0.2 * j;
    p.setXYZ(i, x * r + y * y * 0.34, y + (x - z * 0.4) * 0.21 + y * j * 0.07, z * r - y * 0.08);
  }
  const stone = g.toNonIndexed();
  stone.computeVertexNormals();
  g.dispose();
  return stone;
}

function latheDiamond(r: number, h: number, y: number): T.BufferGeometry {
  return new T.CylinderGeometry(r, r, h, 4, 1).scale(1, 1, 0.43).translate(0, y, 0);
}
export function phantomEdge(): T.BufferGeometry {
  return mergeGeometries([
    new T.CylinderGeometry(0.068, 0.092, 0.72, 4).scale(1, 1, 0.49).translate(0, 0.49, 0),
    new T.ConeGeometry(0.068, 0.22, 4).scale(1, 1, 0.49).translate(0, 0.96, 0),
    latheDiamond(0.14, 0.068, 0.14),
    latheDiamond(0.035, 0.23, 0.015),
    latheDiamond(0.065, 0.055, -0.106),
    latheDiamond(0.026, 0.37, 0.33).translate(0, 0, 0.045),
    new T.BoxGeometry(0.39, 0.034, 0.064).translate(0, 0.12, 0),
    new T.BoxGeometry(0.143, 0.036, 0.066).rotateZ(0.62).translate(0.16, 0.166, 0),
    new T.BoxGeometry(0.143, 0.036, 0.066).rotateZ(-0.62).translate(-0.16, 0.166, 0),
  ]);
}
export function pavise(): T.BufferGeometry {
  const face = new T.Shape();
  face.moveTo(0, 0);
  face.lineTo(0.34, 0.3);
  face.lineTo(0.34, 0.71);
  face.lineTo(0.398, 0.89);
  face.lineTo(0.18, 0.83);
  face.lineTo(0, 1);
  face.lineTo(-0.18, 0.83);
  face.lineTo(-0.398, 0.89);
  face.lineTo(-0.34, 0.71);
  face.lineTo(-0.34, 0.3);
  face.closePath();
  const plate = new T.ExtrudeGeometry(face, {
    depth: 0.055,
    bevelEnabled: true,
    bevelSize: 0.03,
    bevelThickness: 0.05,
    bevelSegments: 2,
  });
  const verts = plate.getAttribute('position');
  for (let i = 0; i < verts.count; i++) verts.setZ(i, verts.getZ(i) + 0.11 - 0.42 * Math.abs(verts.getX(i)));
  plate.computeVertexNormals();
  const gem = new T.OctahedronGeometry(0.107).scale(1, 1.43, 1).translate(0, 0.66, 0.207);
  return mergeGeometries([plate, gem]);
}

// A fluted taper with two collars and a hooked tip. Vertical stretch preserves its narrow ridge.
export function ossuary(): T.BufferGeometry {
  const g = new T.CylinderGeometry(1, 1, 1, 9, 17, true).translate(0, 0.5, 0);
  const a = g.getAttribute('position');
  for (let i = 0; i < a.count; i++) {
    const h = a.getY(i);
    const x = a.getX(i);
    const z = a.getZ(i);
    const r =
      (1 - h) ** 0.76 * (0.69 + 0.14 * Math.cos(3 * Math.atan2(x, z)) + 0.32 * Math.cos(h * 27) * Math.exp(-4 * h));
    a.setXYZ(i, x * r + 2.1 * h * h * h - 0.37 * h, h, z * r * 0.94 + 0.36 * h * h);
  }
  const out = g.toNonIndexed();
  out.computeVertexNormals();
  g.dispose();
  return out;
}
