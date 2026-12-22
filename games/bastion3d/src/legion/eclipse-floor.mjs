// Horde combat • eclipse-floor

import { fbm, snoise, spellFamily, sstep } from '@wc3dev/render';
import { uniform as param, sin, uv as solarUV, smoothstep as step, vec3 as v3, vec4 as v4 } from 'three/tsl';
import * as T from 'three/webgpu';
import { groundY } from '../world/heights.ts';
import { bell, ease } from './geometry.mjs';
import { fx } from './oak-fx.mjs';
import { bossBook } from './stage.mjs';

let solarFloor;

// A single terrain-conforming scorch patch. The fissures have fixed coordinates even when seeking backwards.
const floorAge = param(0);
const floorWarn = param(0);
const floorHeat = param(0);

function solarInk() {
  const s = bossBook.F02.R;
  const p = solarUV()
    .sub(0.5)
    .mul(2.18 * s.outer)
    .toVar();
  const d = p.length().max(0.001).toVar();
  const crag = fbm(v3(p.mul(1.34), 0.68)).toVar();
  const grain = snoise(v3(p.mul(9.2), 1.27)).toVar();
  const rough = crag.mul(0.91).add(grain.mul(0.158)).toVar();
  const r = d.add(rough.mul(0.41));
  const edge = sstep(s.outer + 0.21, s.outer - 0.89, r);
  const u = floorAge
    .sub(
      r
        .sub(s.r)
        .max(0)
        .mul(s.travel / (s.outer - s.r)),
    )
    .toVar();
  const pulse = u.abs().mul(-6.8).exp();
  const burn = step(-0.026, 0.024, u);
  const shock = step(-0.125, 0.013, u).mul(pulse);
  const warp = p
    .add(crag.mul(0.52))
    .add(rough.mul(0.27))
    .add(sin(p.yx.mul(1.8)).mul(0.13));
  const roots = warp.div(warp.length().max(1.43)).mul(2.61).add(warp.mul(0.165));
  const channel = snoise(v3(roots, 1.842)).add(rough.mul(0.38)).abs();
  const veins = fbm(v3(p.mul(0.94), 1.6))
    .add(grain.mul(0.027))
    .abs();
  const lava = lavaTint(channel, crag, veins);
  const lobe = step(-0.097, 0.41, rough).mul(0.86);
  const glow = shock
    .mul(lobe.add(0.14))
    .mul(1.33)
    .add(lava.mul(burn.mul(1.13).add(floorWarn.mul(0.34))));
  const heat = glow
    .mul(floorHeat)
    .mul(edge)
    .mul(
      sstep(s.outer + 0.46, 1, r)
        .mul(0.53)
        .add(0.69),
    );
  const char = burn.mul(0.72).add(floorWarn.mul(0.31)).mul(edge).mul(floorHeat);
  const rgb = v3(1.79, 0.125, 0.004)
    .mul(heat)
    .add(v3(1.47, 0.81, 0.123).mul(heat.mul(heat)));
  return v4(rgb, char.mul(rough.mul(0.21).add(0.93)));
}

function lavaTint(channel, crag, veins) {
  return sstep(0.093, 0.004, channel)
    .mul(sstep(0.61, -0.36, crag))
    .add(
      sstep(0.038, 0.003, veins)
        .mul(step(-0.16, 0.48, crag))
        .mul(0.79),
    );
}

function drawSolarFloor(p, s, t, age) {
  if (!solarFloor) {
    const geo = new T.PlaneGeometry(2.18 * s.outer, 2.18 * s.outer, 32, 32).rotateX(-Math.PI / 2);
    const mat = spellFamily({ rift: solarInk }).rift({ t: 0, seed: 0 });
    solarFloor = new T.Mesh(geo, mat);
    solarFloor.frustumCulled = false;
    solarFloor.renderOrder = 2;
    fx.group.add(solarFloor);
  }
  if (solarFloor.position.x !== p.x || solarFloor.position.z !== p.z) {
    const attr = solarFloor.geometry.getAttribute('position');
    for (let j = 0; j < attr.count; j++) attr.setY(j, groundY(p.x + attr.getX(j), p.z + attr.getZ(j)) + 0.043);
    attr.needsUpdate = true;
    solarFloor.position.set(p.x, 0, p.z);
  }
  solarFloor.visible = true;
  floorAge.value = age;
  floorWarn.value = bell(t, 1.13, 2.68, 3.08, 3.25);
  floorHeat.value = 1 - ease((age - 0.83) / 1.97);
}

export { drawSolarFloor, solarFloor };
