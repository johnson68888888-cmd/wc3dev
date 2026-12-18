// A handful of landmark tufts use the same wind and trample inputs as the grass field.
// Shear the instanced transform, keeping the roots planted and sharing the building shader.
import { smooth } from '@wc3dev/core';
import type { ModelInstances, ModelSlot } from '@wc3dev/render';
import { Matrix4, Vector3 } from 'three/webgpu';
import { SITE_PROPS as P } from '../data/building-study.ts';
import type { SiteKind } from '../data/map-layer.ts';
import { GRASS, WIND } from '../data/terrain.ts';
import { GU } from '../render/uniforms.ts';
import { HALF } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { siteTex } from '../world/site.ts';

const placed: { slot: ModelSlot; pose: Matrix4; grass: boolean }[] = [];
export function clearGroundProps(models: ModelInstances): void {
  for (const a of placed) models.remove(a.slot);
  placed.length = 0;
}
export function siteGroundProps(models: ModelInstances, kind: SiteKind, base: Matrix4): void {
  if (kind !== 'lumber' && kind !== 'mine') return;
  const grass = kind === 'lumber';
  for (const [x, z] of grass ? P.tuft : [P.ruts]) {
    const p = new Vector3(x, 0, z).applyMatrix4(base);
    p.y = groundY(p.x, p.z);
    const pose = base.clone().setPosition(p);
    const slot = models.add(grass ? 'tuft' : 'ruts');
    models.set(slot, pose);
    placed.push({ slot, pose, grass });
  }
}
const temp = new Matrix4();
export function updateTufts(models: ModelInstances): void {
  const w = WIND.grass;
  const t = GU.uTime.value;
  const amp = GU.uWindAmp.value;
  const gain = amp * WIND.gain + WIND.calm;
  const dir = GU.uWindDir.value;
  const { data, width } = siteTex.image;
  if (!data) return;
  for (const a of placed) {
    if (!a.grass) continue;
    const e = temp.copy(a.pose).elements;
    const x = e[12];
    const z = e[14];
    const wear = data[4 * (Math.floor(x + HALF) + width * Math.floor(z + HALF))] / 255;
    const keep = Math.max(0.002, 1 - smooth(...GRASS.trample, wear));
    const along = Math.sin(t * w.rateX + x * w.xByX + z * w.xByZ) * w.ampX * gain + amp * w.lean;
    const across = Math.cos(t * w.rateZ + x * w.zByX) * w.ampZ * gain;
    e[4] = (keep * (dir.x * along - dir.y * across)) / P.height;
    e[5] = keep;
    e[6] = (keep * (dir.y * along + dir.x * across)) / P.height;
    models.set(a.slot, temp);
  }
}
