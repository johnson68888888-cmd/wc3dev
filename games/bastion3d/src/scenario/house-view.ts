// The neutral houses' own smoke, fire and light, once the player has found them; brighter where he holds them.
import { Object3D } from 'three/webgpu';
import type * as Houses from '../legion/works-houses.d.mts';
import * as houses from '../legion/works-houses.mjs';
import { inView } from '../render/in-view.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { LAYER } from './layer-gen.ts';
import { siteKnown } from './site-known.ts';

const { hasAir, houseAir }: typeof Houses = houses;
const frame = new Object3D();
/** Strength at a house nobody holds. */
const WAITS = 0.72;
export function housesView(): void {
  const sites = LAYER.doc?.sites;
  if (!sites) return;
  for (let k = 0; k < sites.length; k++) {
    const d = sites[k];
    const key = d.appearance ?? d.kind;
    const { x, z } = LAYER.sites[k];
    if (!hasAir(key) || !inView(x, z, 12) || !siteKnown(k)) continue;
    frame.position.set(x, groundY(x, z), z);
    frame.rotation.y = ((d.turn ?? 0) * Math.PI) / 2;
    houseAir(frame, key, G.time + k * 7.3, G.scn.own[k] ? 1 : WAITS);
  }
}
