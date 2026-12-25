// The sunken court in a running match: its models are fetched only for a map that has it, its landmarks follow the
// map's, and nothing is drawn that the player cannot see.
import { NO_DRAW } from '../app/env.ts';
import { COURT_POSTS, type CourtSite, isCourtSite } from '../data/court-wild.ts';
import { CAM } from '../render/camera.ts';
import { inView } from '../render/in-view.ts';
import { scene } from '../render/render.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { siteKnown } from '../scenario/site-known.ts';
import { G } from '../sim/game-state.ts';
import { inSight } from '../world/vision.ts';
import { loadTide } from './files.ts';
import { type Hall, HallKit } from './halls.ts';
import { CourtView } from './view.ts';

/** Seconds of the finished opening or waking: what was taken before the map came on screen stands so at once. */
const DONE = 30;
const CREW = ['QE', 'T1', 'PB', 'HB', 'HB', 'C2', 'JA'] as const;

const kit: { view?: CourtView; halls?: HallKit; own: Uint8Array | null } = { own: null };
const standing = new Map<number, Hall>();

export const needsCourt = (): boolean =>
  !NO_DRAW &&
  import.meta.env.MODE !== 'model-lab' &&
  !kit.view &&
  !!LAYER.doc?.sites.some((s) => isCourtSite(s.appearance));

export async function loadCourt(): Promise<void> {
  await loadTide();
  if (kit.view) return;
  const view = new CourtView();
  view.prepare(CREW);
  view.sees = (x, z, r) => inSight(x, z) && inView(x, z, r);
  view.stage = stage;
  kit.view = view;
  kit.halls = new HallKit(view.spray.time);
  // in the scene from the start, so that their shaders are ready with the map's
  for (const post of Object.values(COURT_POSTS)) {
    const { group } = kit.halls.hall(post.model);
    group.visible = false;
    scene.add(group);
  }
}

/** The landmark `site` at (x, z), or nothing while its model is not there. */
export function courtHall(site: CourtSite, x: number, z: number, yaw: number): Hall['group'] | undefined {
  const k = LAYER.doc?.sites.findIndex((d) => d.appearance === site) ?? -1;
  const { model, top } = COURT_POSTS[site];
  const hall = kit.halls?.hall(model);
  if (!hall || k < 0) return;
  hall.place(x, z, top, yaw);
  const held = !!G.scn.own[k];
  hall.opened = held && model === 'B4' ? DONE : -1;
  hall.stirred = held && model === 'B5' ? DONE : -1;
  for (const [n, h] of standing) if (h === hall || !LAYER.doc?.sites[n]) standing.delete(n);
  standing.set(k, hall);
  hall.group.visible = false;
  return hall.group;
}

/** Landmarks near the camera, as their owner has them now. Returns whether any is in the picture. */
function stage(view: CourtView, dt: number): boolean {
  view.focus.x = CAM.tx;
  view.focus.z = CAM.tz;
  let any = false;
  for (const [k, hall] of standing) {
    if (hall.id === 'B4' && G.scn.own[k] && hall.opened < 0) hall.opened = 0;
    if (hall.id === 'B5') {
      if (!G.scn.own[k]) hall.stirred = -1;
      else if (hall.stirred < 0) hall.stirred = 0;
    }
    const seen = siteKnown(k) && inView(hall.x, hall.z, 14);
    hall.group.visible = seen;
    if (!seen) continue;
    any = true;
    hall.frame(dt, view.spray);
  }
  return any;
}
