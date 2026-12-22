// Work in metres before the clone is rotated toward its exit. One set of masks per shared GLB.

import { attribute, cos, float, mix, positionLocal, sin, smoothstep, texture, uniform, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));
function mask(id, x, y, z) {
  if (id === 'T02')
    return +(y > 0.86 && y < 1.78 && Math.abs(x - 0.31) < 0.312 && Math.abs(z + 0.51) < 0.319) * ease((1.77 - y) / 0.3);
  if (id === 'R02') return +(x < -0.935 && Math.abs(z - 0.17) < 0.318 && y > 0.95) * ease((1.93 - y) / 0.39);
  if (id === 'R03')
    return ease((4.85 - y) / 1.62) * ease((-z - 0.165) / 0.12) * ease((y - 2.19) / 0.08) * ease((x + 0.09) / 0.09);
  if (id === 'R05') {
    const d = Math.hypot(x + 1.1, y - 1.9);
    return +(z < -1.092 && z > -1.409 && d < 0.934 && d > 0.12 && y > 1.002);
  }
  if (id === 'R06') return ease((y - 0.45) / 0.47) * ease((0.63 - Math.hypot(x + 0.02, z)) / 0.13);
  return 0;
}
export function prepare(mesh, id, low) {
  const geo = mesh.geometry;
  mesh.updateWorldMatrix(true, false);
  const p = geo.attributes.position;
  const meters = new Float32Array(p.count * 4);
  const point = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    const { x, y, z } = point.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
    meters.set([x, y, z, mask(id, x, y, z)], 4 * i);
  }
  geo.setAttribute('works', new T.BufferAttribute(meters, 4));
  if (id === 'R05') splitRim(geo, low);
}
function finish(mesh, m, id, tex, state) {
  const { clock, workTime, active, bucketY, swing } = state;
  mesh.updateWorldMatrix(true, false);
  const v = attribute('works', 'vec4');
  const { y, z, w } = v;
  const inv = new T.Matrix3().setFromMatrix4(mesh.matrixWorld).invert();
  const move = (delta) => {
    m.positionNode = positionLocal.add(uniform(inv).mul(delta));
  };
  const t = workTime;
  const { r, g, b } = tex;
  const red = smoothstep(0.022, 0.115, r.sub(g.mul(1.64)));
  const violet = smoothstep(0.008, 0.054, b.sub(g.mul(1.25))).mul(smoothstep(0.006, 0.07, r.sub(g)));
  const heat = active.mul(0.81).add(0.19);
  const spot = (a, c, d, span) => smoothstep(0, span, v.xyz.sub(vec3(a, c, d)).length()).oneMinus();
  const hot = vec3(1, 0.19, 0.017);
  const blood = vec3(0.92, 0.022, 0.012);
  if (id === 'R01') {
    const pump = sin(z.mul(4.8).add(y.mul(2.1)).sub(clock.mul(3.1)))
      .mul(0.5)
      .add(0.5)
      .pow(3);
    const sac = red.mul(smoothstep(0.99, 1.35, y));
    const pulse = pump.mul(0.28).add(0.08).mul(heat);
    m.emissiveNode = blood.mul(sac.mul(pulse)).mul(r.mul(4).add(0.12));
    const round = smoothstep(1.14, 1.74, y).mul(smoothstep(2.17, 2.61, y).oneMinus());
    move(vec3(0.009, 0.032, 0.003).mul(round.mul(pump).mul(heat)));
    m.roughnessNode = mix(texture(m.roughnessMap).g.mul(0.94), float(0.31), sac);
  } else if (id === 'R02') {
    move(vec3(0, bucketY.mul(w), 0));
    const eyes = spot(0.59, 1.04, 0.33, 0.21).add(spot(0.67, 1.04, -0.06, 0.21));
    m.emissiveNode = hot.mul(eyes.mul(heat));
  } else if (id === 'R03') {
    move(vec3(swing.mul(w), 0, swing.mul(w).mul(0.46)));
    const cyan = smoothstep(0.012, 0.15, g.sub(r)).mul(smoothstep(0.01, 0.13, b.sub(r)));
    m.emissiveNode = tex.rgb
      .mul(vec3(0.26, 1.37, 1.32))
      .mul(cyan)
      .mul(sin(t.mul(3.43)).mul(0.35).add(1.4).mul(heat).add(0.32));
  } else if (id === 'R04') {
    const lock = spot(0.58, 0.65, -0.01, 0.21);
    const pulse = sin(clock.mul(1.68).sub(y.mul(3.2)))
      .mul(0.5)
      .add(0.5);
    m.emissiveNode = red
      .mul(blood)
      .mul(pulse.mul(0.17).add(0.06))
      .add(lock.mul(hot).mul(pulse.add(0.45)));
  } else tools(m, id, tex, state, { move, v, hot, heat, violet, red, blood, spot });
}
function tools(m, id, tex, state, { move, v, hot, heat, violet, red, blood, spot }) {
  const { clock, workTime: t, active, heart } = state;
  const { x, y, z, w } = v;
  if (id === 'R05') {
    const dx = x.add(1.1);
    const dy = y.sub(1.9);
    const phase = t.mul(-1.48);
    const c = cos(phase);
    const s = sin(phase);
    move(vec3(dx.mul(c).sub(dy.mul(s)).sub(dx), dy.mul(c).add(dx.mul(s)).sub(dy), 0).mul(w));
    const grate = spot(0.5, 1.41, 0.19, 0.96);
    m.emissiveNode = hot.mul(
      grate.mul(active).mul(
        sin(t.mul(14).add(z.mul(17)))
          .mul(0.085)
          .add(0.12),
      ),
    );
  } else if (id === 'R06') {
    move(
      v.xyz
        .sub(vec3(0, 1.24, 0))
        .mul(heart.mul(0.077))
        .mul(w),
    );
    const wave = sin(
      clock.mul(4.8).sub(
        v.xyz
          .sub(vec3(0, 1.32, 0))
          .length()
          .mul(5.1),
      ),
    )
      .mul(0.5)
      .add(0.5)
      .pow(6);
    m.emissiveNode = blood.mul(red).mul(wave.mul(0.54).add(heart.mul(0.14)).add(0.043));
    m.roughnessNode = mix(texture(m.roughnessMap).g, float(0.27), red.mul(0.86));
  } else research(m, id, tex, state, { move, v, hot, heat, violet, spot });
}
function research(m, id, tex, state, { move, v, hot, heat, violet, spot }) {
  const { workTime: t, active, pressY, charge, commands } = state;
  const { x, y, z, w } = v;
  const { r, g, b } = tex;
  if (id === 'T01') {
    const green = smoothstep(0.018, 0.15, g.sub(b)).mul(smoothstep(0.0, 0.032, g.sub(r.mul(0.93))));
    const window = smoothstep(0.28, 0.75, r)
      .mul(smoothstep(0.12, 0.37, g))
      .mul(smoothstep(0.08, 0.26, g.sub(b)));
    const glass = spot(-0.58, 1.98, -1.04, 0.82)
      .add(spot(-0.58, 1.32, -1.78, 0.49))
      .add(spot(-1.1, 0.8, -1.67, 0.38));
    const rolling = sin(
      y
        .mul(33)
        .add(sin(z.mul(18).add(t.mul(3))))
        .sub(t.mul(6.2)),
    )
      .mul(0.21)
      .add(0.79);
    m.emissiveNode = tex.rgb
      .mul(vec3(1.19, 1.31, 0.11))
      .mul(green)
      .mul(rolling.mul(heat))
      .add(vec3(0.044, 0.135, 0.007).mul(glass.mul(rolling).mul(heat)))
      .add(vec3(0.69, 0.27, 0.031).mul(window));
  } else if (id === 'T02') {
    move(vec3(0, pressY.mul(w), 0));
    m.emissiveNode = hot.mul(spot(0.31, 0.81, -0.51, 0.49).mul(active).mul(charge.mul(1.5).add(0.44)));
  } else if (id === 'T03') {
    const ink = sin(x.mul(8).sub(t.mul(3)))
      .mul(0.5)
      .add(0.5);
    const page = spot(0.35, 1.71, -0.04, 0.92).mul(ink).mul(0.28);
    m.emissiveNode = vec3(0.63, 0.071, 1.24)
      .mul(violet.mul(ink.mul(1.37).add(0.46)).add(page))
      .mul(heat);
  } else if (id === 'T04') {
    m.emissiveNode = hot
      .mul(
        spot(0.24, 2.38, 1.1, 0.34)
          .mul(commands.x)
          .add(spot(-0.12, 2.38, -1.27, 0.33).mul(commands.y)),
      )
      .mul(1.42);
  }
}

// The Tripo wheel and frame share vertices where the axle and the bottom of the rim meet the masonry.
// Duplicate only the boundary points, so each triangle is rigid for either index set.
function splitRim(geo, low) {
  const map = new Map();
  const n = geo.attributes.position.count;
  for (const ix of [geo.index.array, low]) separate(ix, geo.attributes.works, map, n);
  duplicateRim(geo, map, n);
}
function separate(ix, weights, map, n) {
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i];
    const b = ix[i + 1];
    const c = ix[i + 2];
    const w = weights.getW(a) + weights.getW(b) + weights.getW(c);
    if (w === 0 || w === 3) continue;
    for (let j = i; j < i + 3; j++) {
      const k = ix[j];
      if (weights.getW(k) === 0) continue;
      if (!map.has(k)) map.set(k, n + map.size);
      ix[j] = map.get(k);
    }
  }
}
function duplicateRim(geo, map, n) {
  const src = [...map.keys()];
  const max = Math.max(...src);
  if (n + map.size >= 65535 || max >= n) throw Error('wheel indices');
  for (const [key, att] of Object.entries(geo.attributes)) {
    copyRim(geo, src, n, key, att);
  }
}
function copyRim(geo, src, n, key, att) {
  const s = att.itemSize;
  const packed = att.isInterleavedBufferAttribute;
  const stride = packed ? att.data.stride : s;
  const offset = packed ? att.offset : 0;
  const output = new att.array.constructor(s * (n + src.length));
  for (let i = 0; i < n + src.length; i++) {
    const k = i < n ? i : src[i - n];
    for (let j = 0; j < s; j++)
      output[i * s + j] = key === 'works' && j === 3 && i >= n ? 0 : att.array[k * stride + j + offset];
  }
  geo.setAttribute(key, new T.BufferAttribute(output, s, att.normalized));
}

export function surface(mesh, id, state) {
  const { clock } = state;
  mesh.castShadow = mesh.receiveShadow = true;
  const base = mesh.material;
  for (const tex of [base.map, base.normalMap, base.metalnessMap]) if (tex) tex.anisotropy = 4;
  const m = new T.MeshStandardNodeMaterial();
  for (const k of [
    'map',
    'roughness',
    'metalness',
    'roughnessMap',
    'metalnessMap',
    'normalMap',
    'side',
    'vertexColors',
  ])
    m[k] = base[k];
  m.color.copy(base.color);
  m.normalScale.copy(base.normalScale).multiplyScalar(0.84);
  m.side = T.DoubleSide;
  m.metalness *= 0.76;
  m.roughness *= 0.93;
  const pigment = texture(base.map);
  const { r, g, b } = pigment;
  m.colorNode = pigment.rgb.mul(id === 'T04' ? vec3(1.91, 1.44, 1.37) : vec3(1.32));
  if (id === 'T04') {
    // Local mesh coordinates run from -1 (bottom) to +1 (top).
    const p = positionLocal;
    const distance = p.z.sub(0.01).abs();
    const fabric = smoothstep(0.017, 0.065, distance)
      .mul(
        smoothstep(0.228, 0.26, p.x.negate())
          .mul(smoothstep(0.315, 0.35, p.x.negate()).oneMinus())
          .mul(smoothstep(0.218, 0.25, distance).oneMinus()),
      )
      .mul(smoothstep(0.01, 0.13, p.y.add(0.28)))
      .mul(smoothstep(0.04, 0.85, p.y.negate().add(0.81)));
    const wave = sin(p.z.mul(18).add(p.y.mul(5)).add(clock.mul(2.8)))
      .mul(0.025)
      .add(sin(p.y.mul(12).add(clock.mul(4))).mul(0.009));
    m.positionNode = p.add(vec3(wave.mul(fabric), 0, 0));
  } else if (id === 'T05') {
    m.emissiveNode = vec3(0.66, 0.022, 0.36)
      .mul(smoothstep(0.03, 0.17, b.sub(g.mul(1.65))))
      .mul(smoothstep(0.032, 0.13, r.sub(g)))
      .mul(sin(clock.mul(1.8)).mul(0.18).add(0.87));
  }
  finish(mesh, m, id, pigment, state);
  mesh.material = m;
}
