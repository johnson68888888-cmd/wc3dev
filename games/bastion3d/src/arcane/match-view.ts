// The arcane court in a running match: its models and sounds are fetched only for a map that has it, its halls follow
// the map's landmarks, and nothing is drawn or heard that the player cannot see.
import type * as T from 'three/webgpu';
import { NO_DRAW } from '../app/env.ts';
import sfxSkyUrl from '../assets/sfx/sfx-sky.mp3?url';
import { SFX_SKY } from '../assets/sfx/sfx-sky.ts';
import { keepAtlas } from '../audio/sound.ts';
import { ARCHMAGES, COURT_RANKS, LORDS, type MageId } from '../data/arcane.ts';
import { ARCANE_POSTS, type ArcaneSite, isArcaneSite } from '../data/arcane-wild.ts';
import { inView } from '../render/in-view.ts';
import { scene } from '../render/render.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { siteKnown } from '../scenario/site-known.ts';
import { G } from '../sim/game-state.ts';
import { addGuestView } from '../units/guest-view.ts';
import { groundY } from '../world/heights.ts';
import { inSight } from '../world/vision.ts';
import { ArcaneCourtView } from './arcane-view.ts';
import { loadArcane } from './files.ts';
import { HALL_SHOWS } from './hall-show.ts';
import type { Loom } from './loom.ts';
import { CourtPiece } from './piece.ts';
import { MAGES } from './roster.ts';
import { prepareSpires, spireFrame } from './spire-view.ts';

interface Hall {
  readonly site: ArcaneSite;
  readonly piece: CourtPiece;
  readonly size: number;
  /** 0..1 of its full power. */
  work: number;
}
const kit: { view?: ArcaneCourtView } = {};
const halls = new Map<ArcaneSite, Hall>();
/** Landmark of the map -> the hall that stands there. */
const placed = new Map<number, Hall>();

export const needsArcane = (): boolean =>
  !NO_DRAW &&
  import.meta.env.MODE !== 'model-lab' &&
  !kit.view &&
  !!LAYER.doc?.sites.some((s) => isArcaneSite(s.appearance));

/** Everybody who may be on screen at once from the start: two of the ranks, and each archmage's image. */
const CREW: readonly MageId[] = [...LORDS, ...ARCHMAGES, ...COURT_RANKS, ...COURT_RANKS];
export async function loadCourtHouse(): Promise<void> {
  await loadArcane();
  if (kit.view) return;
  void keepAtlas(sfxSkyUrl, SFX_SKY); // they share the forge's sounds
  const view = new ArcaneCourtView();
  view.company.prepare(CREW);
  view.company.prepare([...ARCHMAGES, 'E05R'], true);
  view.sees = (x, z, r) => inSight(x, z) && inView(x, z, r);
  view.more = stage;
  kit.view = view;
  // in the scene from the start, so that their shaders are ready with the map's
  for (const [site, { model, s }] of Object.entries(ARCANE_POSTS)) {
    const piece = new CourtPiece(model);
    piece.root.scale.setScalar(s);
    piece.root.visible = false;
    halls.set(site as ArcaneSite, { site: site as ArcaneSite, piece, size: s, work: 0 });
    scene.add(piece.root);
  }
  prepareSpires();
  scene.add(view.group);
  addGuestView((gdt, a) => {
    for (const [k, hall] of placed) stand(k, hall, gdt);
    spireFrame(G.time, gdt, a);
    view.frame(gdt, a);
  });
}
/** The landmark `site` at (x, z), or nothing while its model is not there. */
export function arcaneHall(site: ArcaneSite, x: number, z: number, yaw: number): T.Group | undefined {
  const k = LAYER.doc?.sites.findIndex((d) => d.appearance === site) ?? -1;
  const hall = halls.get(site);
  if (!hall || k < 0) return;
  hall.piece.place(x, z, yaw);
  hall.work = 0;
  for (const [n, h] of placed) if (h === hall || !LAYER.doc?.sites[n]) placed.delete(n);
  placed.set(k, hall);
  hall.piece.root.visible = false;
  return hall.piece.root;
}
/** The palace is at full power while its master is awake, any other house while the player holds it. */
function wants(k: number, { site }: Hall): number {
  if (site !== 'arcane-palace') return G.scn.own[k] ? 0.45 : 0;
  return MAGES.some((m) => m.key > 0 && m.kin.hp > 2e4 && !m.asleep) ? 1 : 0;
}
function stand(k: number, hall: Hall, dt: number): void {
  const { root, power } = hall.piece;
  const { x, z } = root.position;
  root.visible = siteKnown(k) && inView(x, z, 20);
  if (!root.visible) return;
  hall.work += (wants(k, hall) - hall.work) * Math.min(1, dt * 1.5);
  power.value = 0.6 + hall.work;
  hall.piece.drift(G.time, hall.size);
}
/** The halls' own light, in the court's pools. */
function stage(l: Loom): void {
  for (const { piece, size, work } of placed.values()) {
    const { root } = piece;
    if (!root.visible) continue;
    const { x, z } = root.position;
    const y = piece.id === 'B01' ? root.position.y : groundY(x, z);
    const [s, c] = [Math.sin(root.rotation.y) * size, Math.cos(root.rotation.y) * size];
    HALL_SHOWS[piece.id]?.(l, { at: (r, up, f) => [x + r * c + f * s, y + up * size, z - r * s + f * c], work });
  }
}
