// Imported hero models: a GLB at assets/heroes/<unit key>.glb (inlined into the single-file build) replaces that
// hero's procedural figure once loaded and auto-rigged; without one, or if it fails, the procedural one stays.
import { type HumanoidMaps, importFigure, loadHumanoidGlb, simplifyFigure } from '@wc3dev/figure';
import type { Vec3 } from '@wc3dev/procgeo';
import type * as THREE from 'three/webgpu';
import type { UnitKey } from './data/units.ts';

/** Share of the triangles the shadow proxy keeps. */
const SHADOW_LOD = 0.25;

const GLBS = import.meta.glob<string>('../assets/heroes/*.glb', { query: '?url', import: 'default', eager: true });

/** Unit keys that have an imported model, with its (data) URL. */
export function heroGlbs(): [UnitKey, string][] {
  return Object.entries(GLBS).map(([path, url]) => [path.replace(/^.*\/|\.glb$/g, '') as UnitKey, url]);
}

/** An imported hero ready for a Crowd and a textured hero material. */
export interface ImportedHero {
  geo: THREE.BufferGeometry;
  lo: THREE.BufferGeometry;
  piv: readonly Vec3[];
  maps: HumanoidMaps;
}

/** Fetches, bakes and auto-rigs a hero GLB to the procedural hero's height `h` (m). */
export async function importHero(url: string, h: number): Promise<ImportedHero> {
  const data = await (await fetch(url)).arrayBuffer();
  const glb = await loadHumanoidGlb(data);
  const fig = importFigure(glb.geo, { h, weapon: glb.weapon });
  return { geo: fig.geo, lo: await simplifyFigure(fig.geo, SHADOW_LOD), piv: fig.piv, maps: glb.maps };
}
