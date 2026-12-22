// Portal membrane and pressure fronts at the two horn mouths.
import { attribute, positionLocal, sin, smoothstep, uv, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
// A rift between the two horned jambs, fed by the existing magenta veins.
// The aperture ends at the threshold. It never draws on the terrain.
export function breach(clock) {
  const m = new T.MeshBasicNodeMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false });
  m.forceSinglePass = true;
  const v = uv().y;
  const u = uv().x.sub(0.5).mul(2);
  const taper = smoothstep(0.44, 1, v).mul(0.87).oneMinus();
  const side = u.abs().div(taper);
  const curl = sin(v.mul(13).sub(clock.mul(2.2)).add(u.mul(4))).mul(0.045);
  const d = side.add(curl);
  const fold = sin(
    d
      .mul(20)
      .add(v.mul(5))
      .add(clock.mul(2.4))
      .add(sin(v.mul(24).sub(clock.mul(3))).mul(1.4)),
  )
    .mul(0.5)
    .add(0.5);
  const rim = smoothstep(0.52, 0.91, d).mul(smoothstep(0.92, 1.06, d).oneMinus());
  const line = fold.pow(6).mul(0.62).add(0.21).mul(d);
  const glint = sin(clock.mul(1.8).sub(v.mul(12)))
    .mul(0.18)
    .add(0.87);
  m.colorNode = vec3(0.021, 0.003, 0.041)
    .add(vec3(0.51, 0.018, 0.36).mul(rim.add(line).mul(glint)))
    .add(vec3(0.5, 0.075, 0.28).mul(fold.pow(12)).mul(rim));
  m.opacityNode = smoothstep(0.9, 1.06, d)
    .oneMinus()
    .mul(smoothstep(0.94, 1, v).oneMinus())
    .mul(0.94);
  const pane = new T.Mesh(new T.PlaneGeometry(1.37, 3.44), m);
  pane.rotation.y = Math.PI / 2;
  pane.position.set(0, 2.23, 0);
  return pane;
}

// Broken wave fronts travel along the axes of both horn mouths.
// The six faces are batched, and opacity goes to zero at both ends of each blast.
function fronts() {
  const geo = new T.BufferGeometry();
  const origins = [];
  const normal = [];
  const offsets = [];
  const delay = [];
  const uvs = [];
  const ix = [];
  const dz = new T.Vector3();
  const dx = new T.Vector3();
  const dy = new T.Vector3();
  for (let side = 0; side < 2; side++) {
    const x = side ? -0.12 : 0.24;
    const z = side ? -1.27 : 1.09;
    const s = side ? -1 : 1;
    dz.set(0.63, 0.59, 0.59 * s).normalize();
    dx.set(dz.z, 0, -dz.x).normalize();
    dy.crossVectors(dz, dx);
    for (let i = 0; i < 3; i++) {
      const n = delay.length;
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        origins.push(x, 2.37, z);
        offsets.push(dx.x * u + dy.x * v, dx.y * u + dy.y * v, dx.z * u + dy.z * v);
        normal.push(dz.x, dz.y, dz.z);
        uvs.push(u, v);
        delay.push(side * 0.108 + i * 0.028);
      }
      ix.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
  }
  for (const [key, data, stride] of [
    ['position', origins, 3],
    ['axis', normal, 3],
    ['outward', offsets, 3],
    ['stagger', delay, 1],
    ['uv', uvs, 2],
  ])
    geo.setAttribute(key, new T.Float32BufferAttribute(data, stride));
  geo.setIndex(ix);
  return geo;
}
export function wake({ workTime, active }) {
  const geo = fronts();
  const mat = new T.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
  });
  const phase = workTime.div(6.7).sub(attribute('stagger', 'float')).fract().mul(7.68).min(1);
  const d = uv();
  const ripples = sin(d.x.mul(11).add(d.y.mul(8)).add(phase.mul(6))).mul(0.016);
  const arc = d.length().add(ripples).sub(0.73).abs();
  const fade = sin(phase.mul(Math.PI)).max(0).pow(0.54).mul(phase.oneMinus().pow(0.74));
  const gaps = smoothstep(-0.23, 0.83, sin(d.x.mul(5.6).add(phase.mul(3))).add(sin(d.y.mul(6.3).add(d.x.mul(2)))));
  mat.positionNode = positionLocal
    .add(attribute('axis', 'vec3').mul(phase.mul(1.77)))
    .add(attribute('outward', 'vec3').mul(phase.mul(0.82).add(0.26)));
  mat.opacityNode = smoothstep(0, 0.058, arc)
    .oneMinus()
    .add(smoothstep(0.02, 0.21, arc).oneMinus().mul(0.19))
    .mul(gaps)
    .mul(fade)
    .mul(active);
  mat.colorNode = vec3(1.48, 0.52, 0.089);
  mat.forceSinglePass = true;
  const wake = new T.Mesh(geo, mat);
  wake.renderOrder = 6;
  geo.computeBoundingSphere();
  geo.boundingSphere.radius += 3;
  return wake;
}
