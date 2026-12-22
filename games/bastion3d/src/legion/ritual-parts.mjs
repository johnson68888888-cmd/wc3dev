// Cut moving pieces out of the delivered Tripo mesh once. Pivots are in original +X-facing coordinates.
import { SHADOW_LAYER, worldGeometry } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { buildingGeometry } from '../buildings/building-lod.ts';
import { divide } from './fort-parts.mjs';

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
    for (const s of [-1, 1]) cut(`shell${s}`, (_x, y, z) => z * s >= 0 && y > -0.422, [0, -0.422, s * 0.08]);
  }
  if (id === 'A03') {
    for (const s of [-1, 1])
      cut(`neck${s}`, (_x, y, z) => y > -0.265 && s * z > Math.min(0.153, 0.067 + (y + 0.26) * 0.37), [
        -0.108,
        -0.235,
        0.105 * s,
      ]);
    cut('neck0', (_x, y) => y > -0.231, [-0.082, -0.231, 0]);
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
  mesh.material.side = T.DoubleSide;
  mesh.material.color.multiplyScalar(1.26);
  mesh.material.metalness *= 0.78;
  mesh.receiveShadow = true;
  mesh.name = 'base';
  const parts = [{ geo, full: geo.index, far: low, shadow: low }];
  pieces(id, (name, inside, pivot) => {
    divide(mesh, parts, inside, pivot).name = name;
  });
  for (const p of parts) {
    const body = root.children.find((o) => o.geometry === p.geo);
    body.castShadow = false;
    const { shadow } = buildingGeometry(p.geo, { low: p.far.array, shadow: p.shadow.array });
    const caster = new T.Mesh(shadow, body.material);
    caster.layers.set(SHADOW_LAYER);
    caster.castShadow = true;
    body.add(caster);
  }
}
