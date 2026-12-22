// Cut moving pieces out of the delivered Tripo mesh once. Pivots are in original +X-facing coordinates.
import { SHADOW_LAYER, worldGeometry } from '@wc3dev/render';
import { materialRoughness } from 'three/tsl';
import * as T from 'three/webgpu';
import { buildingGeometry } from '../buildings/building-lod.ts';
import { surface } from './fort-motion.mjs';
import { divide } from './fort-parts.mjs';
import { skin } from './ritual-shell.mjs';
import { weave } from './weave.mjs';

/** What it crumbles into, still warm at the edge. */
const DUST = [0.5, 0.16, 0.05];
function cage(cut) {
  cut('roof', (_x, y) => y > 0.216, [-0.34, 0.216, 0]);
  cut('lock', (x, y, z) => x > 0.346 && Math.abs(y + 0.04) < 0.086 && Math.abs(z) < 0.089, [0.36, -0.04, 0]);
  for (const s of [-1, 1]) {
    cut(
      `chain${s}`,
      (x, y, z) => x > 0.324 - y * 0.085 && Math.abs(y + 0.04 - s * z * 0.6) < 0.027 && Math.abs(z) < 0.34,
      [0.34, -0.04, 0],
    );
    cut(`gate${s}`, (x, y, z) => x > 0.235 && z * s >= 0 && Math.abs(z) < 0.286 && y < 0.216 && y > -0.306, [
      0.31,
      -0.06,
      0.286 * s,
    ]);
  }
}

function pieces(id, cut) {
  if (id === 'A04') cage(cut);
  if (id === 'A02') {
    // hinged at the back of the cup it stands in
    for (const s of [-1, 1]) cut(`shell${s}`, (_x, y, z) => z * s >= 0 && y > -0.422, [-0.24, -0.422, s * 0.03]);
  }
}

export function prepare(root, id, low) {
  root.updateMatrixWorld(true);
  const mesh = root.getObjectByProperty('isMesh', true);
  const geo = worldGeometry(mesh, { position: 3, normal: 3, uv: 2 });
  root.clear();
  root.add(mesh);
  mesh.position.set(0, 0, 0);
  mesh.scale.setScalar(1);
  mesh.quaternion.identity();
  mesh.geometry = geo;
  mesh.material = surface(mesh.material);
  mesh.material.side = T.DoubleSide;
  mesh.material.color.multiplyScalar(1.26);
  mesh.material.metalness *= id === 'A04' ? 0.3 : 0.78;
  // rust and rotten wood: thrown open against a low sun, the lid must not shine
  if (id === 'A04') mesh.material.roughnessNode = materialRoughness.max(0.96);
  mesh.receiveShadow = true;
  mesh.name = 'base';
  if (id === 'A02') skin(mesh.material);
  geo.computeBoundingBox();
  weave(mesh.material, geo.boundingBox.min.y, geo.boundingBox.max.y, DUST);
  const parts = [{ geo, full: geo.index, far: low, shadow: low }];
  pieces(id, (name, inside, pivot) => {
    divide(mesh, parts, inside, pivot).name = name;
  });
  for (const p of parts) {
    const body = root.children.find((o) => o.geometry === p.geo);
    body.castShadow = false;
    const { shadow } = buildingGeometry(p.geo, { low: p.far.array, shadow: p.shadow.array });
    // the shadow breathes with the skin
    if (id === 'A02') shadow.setAttribute('normal', p.geo.getAttribute('normal'));
    const caster = new T.Mesh(shadow, body.material);
    caster.layers.set(SHADOW_LAYER);
    caster.castShadow = true;
    body.userData.pivot = body.position.clone();
    caster.userData.pivot = body.userData.pivot;
    body.add(caster);
  }
}
