// The sky forge in a running match: its models, relics and sounds are fetched only for a map that has it, its halls
// follow the map's landmarks, and nothing is drawn or heard that the player cannot see.
import type * as T from 'three/webgpu';
import { NO_DRAW } from '../app/env.ts';
import sfxSkyUrl from '../assets/sfx/sfx-sky.mp3?url';
import { SFX_SKY } from '../assets/sfx/sfx-sky.ts';
import { keepAtlas } from '../audio/sound.ts';
import { isForm } from '../data/sky-boss.ts';
import { SHOCK } from '../data/sky-grid.ts';
import { SKY_POSTS, type SkySite } from '../data/sky-wild.ts';
import { inView } from '../render/in-view.ts';
import { scene } from '../render/render.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { siteKnown } from '../scenario/site-known.ts';
import { G } from '../sim/game-state.ts';
import { addGuestView } from '../units/guest-view.ts';
import { groundY } from '../world/heights.ts';
import { inSight } from '../world/vision.ts';
import type { Emperor } from './emperor.ts';
import { loadSky } from './files.ts';
import { ForgeView } from './forge-view.ts';
import { Machine } from './machine.ts';
import { MECH_MODELS, mechFrame, prepareMechs } from './mech-view.ts';
import { gridLines } from './plants.ts';
import { FIGHTERS } from './roster.ts';
import { Plant } from './works.ts';

/** Seconds of the finished opening: what was taken before the map came on screen stands so at once. */
const DONE = 30;
const isSkySite = (key: string | undefined): key is SkySite => !!key && Object.hasOwn(SKY_POSTS, key);
const CREW = Object.values(SKY_POSTS).flatMap((p) => p.crew);
const HALLS = Object.values(SKY_POSTS).map((p) => p.model);

const kit: { view?: ForgeView } = {};
const halls = new Map<SkySite, Plant>();
/** Landmark of the map -> the hall that stands there. */
const placed = new Map<number, Plant>();

export const needsForge = (): boolean =>
  !NO_DRAW &&
  import.meta.env.MODE !== 'model-lab' &&
  !kit.view &&
  !!LAYER.doc?.sites.some((s) => isSkySite(s.appearance));

export async function loadForge(): Promise<void> {
  await loadSky([...new Set([...HALLS, ...MECH_MODELS, ...CREW, 'J3' as const])]);
  if (kit.view) return;
  void keepAtlas(sfxSkyUrl, SFX_SKY);
  const view = new ForgeView();
  view.crew.prepare([...CREW, 'J3']);
  view.sees = (x, z, r) => inSight(x, z) && inView(x, z, r);
  view.stage = (dt) => [...stage(dt), ...mechFrame(dt)];
  view.fence = () =>
    gridLines()
      .filter(([a, b]) => inView((a.x + b.x) / 2, (a.z + b.z) / 2, SHOCK.line))
      .map(([a, b]) => [foot(a), foot(b), 1]);
  kit.view = view;
  // in the scene from the start, so that their shaders are ready with the map's
  for (const [site, { model }] of Object.entries(SKY_POSTS)) {
    const hall = new Plant(new Machine(model));
    hall.m.root.visible = false;
    halls.set(site as SkySite, hall);
    scene.add(hall.m.root);
  }
  prepareMechs();
  scene.add(view.group);
  addGuestView((gdt, a) => view.frame(gdt, a));
}

const foot = ({ x, z }: { x: number; z: number }) => ({ x, y: groundY(x, z), z });
/** The landmark `site` at (x, z), or nothing while its model is not there. */
export function skyHall(site: SkySite, x: number, z: number, yaw: number): T.Group | undefined {
  const k = LAYER.doc?.sites.findIndex((d) => d.appearance === site) ?? -1;
  const hall = halls.get(site);
  if (!hall || k < 0) return;
  hall.m.place(x, z, yaw);
  hall.act = site === 'sky-vault' && G.scn.own[k] ? DONE : -1;
  for (const [n, h] of placed) if (h === hall || !LAYER.doc?.sites[n]) placed.delete(n);
  placed.set(k, hall);
  hall.m.root.visible = false;
  return hall.m.root;
}

/** The vault stands open once it has paid; the shrine spreads its wings when its master wakes. */
function called(site: string | undefined, k: number): boolean {
  if (site === 'sky-vault') return !!G.scn.own[k];
  if (site !== 'sky-palace') return false;
  const lord = FIGHTERS.find((f) => f.key > 0 && isForm(f.id)) as Emperor | undefined;
  return !!lord && !lord.asleep;
}
/** The halls near the camera, as their owner has them now. */
function stage(dt: number): readonly Plant[] {
  const seen: Plant[] = [];
  for (const [k, hall] of placed) {
    const site = LAYER.doc?.sites[k]?.appearance;
    if (!called(site, k)) hall.act = -1;
    else if (hall.act < 0) hall.act = 0;
    const { x, z } = hall.m.root.position;
    hall.m.root.visible = siteKnown(k) && inView(x, z, 20);
    if (!hall.m.root.visible) continue;
    seen.push(hall);
    const { glow, charge } = hall.m;
    glow.value += (1 + charge * 1.8 - glow.value) * Math.min(1, dt * 5);
  }
  return seen;
}
