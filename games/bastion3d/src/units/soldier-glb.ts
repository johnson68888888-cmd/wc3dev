// The soldier appearances; their attached props follow the same GPU pose. Each casts its shadow from a coarse index.

import type { Crowd } from '@wc3dev/figure';
import type { BufferAttribute } from 'three/webgpu';
import fire from '../assets/models/firebearer.glb?url';
import fireLow from '../assets/models/firebearer.lod?url';
import guard from '../assets/models/guardsman.glb?url';
import guardLow from '../assets/models/guardsman.lod?url';
import mortar from '../assets/models/mortar.glb?url';
import mortarLow from '../assets/models/mortar.lod?url';
import priest from '../assets/models/priest.glb?url';
import priestLow from '../assets/models/priest.lod?url';
import ranger from '../assets/models/ranger-unit.glb?url';
import rangerLow from '../assets/models/ranger-unit.lod?url';
import sniper from '../assets/models/sniper.glb?url';
import sniperLow from '../assets/models/sniper.lod?url';
import type { CrowdKey } from '../data/hero-glb.ts';
import { SOLDIER_LOOK } from '../data/view-units.ts';
import { installFigure } from '../render/figure-glb.ts';
import { loadLod } from '../render/figure-lod.ts';

const FILES: Record<CrowdKey, readonly [string, string]> = {
  mortar: [mortar, mortarLow],
  priest: [priest, priestLow],
  ranger: [ranger, rangerLow],
  sniper: [sniper, sniperLow],
  firebearer: [fire, fireLow],
  guardsman: [guard, guardLow],
};

// Keep the same geometry, materials and poses. Hysteresis keeps a panning camera from toggling the index.
const formations: { crowd: Crowd; fine: BufferAttribute; coarse: BufferAttribute }[] = [];
export function formationDetail(distance: number, lod: number): void {
  const d = SOLDIER_LOOK.formation;
  for (const { crowd, fine, coarse } of formations) {
    const g = crowd.geo;
    const low = g.index === coarse;
    const far = distance >= (low ? d.near : d.far);
    const many = g.instanceCount >= (low ? d.leave : d.enter);
    const index = lod <= d.lod && far && many ? coarse : fine;
    if (g.index !== index) g.setIndex(index);
  }
}
export async function loadSoldierFigures(crowds: Record<CrowdKey, Crowd>): Promise<void> {
  const look = { rim: SOLDIER_LOOK.rim };
  await Promise.all(
    (Object.keys(FILES) as CrowdKey[]).map(async (key) => {
      const [model, low] = FILES[key];
      const [index] = await Promise.all([loadLod(low), installFigure(crowds[key], key, model, look)]);
      const crowd = crowds[key];
      const fine = crowd.geo.index;
      if (!fine) throw Error('Missing formation geometry');
      crowd.shadowFrom(index);
      formations.push({ crowd, fine, coarse: index });
    }),
  );
}
