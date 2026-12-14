// Ground tint of a hand-made map's zones (swamp, sanctum, flood): one RGBA texel per cell holding each kind's cover,
// refilled when a zone switches; ground.ts mixes the zone colours in.
import { mix, texture, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { MAP_SIZES } from '../data/map.ts';
import { MAP_LOOK } from '../data/map-layer.ts';
import { G } from '../sim/game-state.ts';
import { LAYOUT, N, NN } from '../world/grid.ts';
import { mapUV } from '../world/site.ts';
import { gZone, LAYER } from './layer-gen.ts';

const TEX_N = Math.max(...Object.values(MAP_SIZES));
const data = new Uint8Array(TEX_N * TEX_N * 4);
const tex = new THREE.DataTexture(data, TEX_N, TEX_N, THREE.RGBAFormat, THREE.UnsignedByteType);
tex.magFilter = tex.minFilter = THREE.LinearFilter;
tex.needsUpdate = true;
/** Channel per zone kind. */
const CH = { swamp: 0, sanctum: 1, flood: 2 } as const;

let shownVer = -1;
let shownZones = -1;

/** Refills the texture when the map or the zones that are on changed. */
export function zoneTexUpdate(): void {
  const on = G.scn.zones;
  if (shownVer === LAYOUT.mapVer && shownZones === on) return;
  shownVer = LAYOUT.mapVer;
  shownZones = on;
  data.fill(0);
  const zones = LAYER.doc?.zones ?? [];
  for (let c = 0; c < NN; c++) {
    const m = gZone[c] & on;
    if (!m) continue;
    const t = ((c / N) | 0) * TEX_N + (c % N);
    for (let k = 0; k < zones.length; k++) if (m & (1 << k)) data[t * 4 + CH[zones[k].kind]] = 255;
  }
  tex.needsUpdate = true;
}

/** `col` with the zones' tints mixed in at ground point xz. */
export function zoneTint(col: THREE.Node<'vec3'>, xz: THREE.Node<'vec2'>): THREE.Node<'vec3'> {
  const z = texture(tex, mapUV(xz));
  const Z = MAP_LOOK.zone;
  const swamp = mix(col, vec3(Z.swamp[0], Z.swamp[1], Z.swamp[2]), z.r.mul(Z.swamp[3]));
  const holy = swamp.mul(mix(vec3(1), vec3(Z.sanctum[0], Z.sanctum[1], Z.sanctum[2]).mul(1.6), z.g.mul(Z.sanctum[3])));
  return mix(holy, vec3(Z.flood[0], Z.flood[1], Z.flood[2]), z.b.mul(Z.flood[3]));
}
