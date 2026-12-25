// The lab pages that play casts in a running match: one actor on open ground, fresh targets for each round, the camera
// on an orbit round it. Blows, camera shake and the short hold of the picture are the match's own.
import { hideInstance } from '@wc3dev/render';
import { startGame } from '../app/session.ts';
import { DUTY } from '../data/duty.ts';
import { LAB_PAGES } from '../data/lab-pages.ts';
import { HOST, HOST_WEAPONS } from '../data/legion.ts';
import { RISE } from '../data/rise.ts';
import { hostAsset } from '../legion/assets.ts';
import { relicIds } from '../legion/birth.ts';
import { CAM } from '../render/camera.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { standing } from '../trees/tree-fall.ts';
import { nightSnap } from '../weather/night-view.ts';
import { type Drill, emptyField, LAB_MAP, SPOT } from './drill-fixture.ts';
import { dutyDrills } from './duty-drill-fixture.ts';
import { heroDrills } from './hero-drill-fixture.ts';
import { keyed, LabFrame, markKey } from './lab-frame.ts';
import { orbit, orbitAt } from './lab-orbit.ts';
import { legionDrills } from './legion-drill-fixture.ts';
import { toggleLabNight } from './model-lab-fixture.ts';
import { templeDrills } from './temple-drill-fixture.ts';

const CLEAR = 24;

async function arena(): Promise<void> {
  await startGame(1, LAB_MAP);
  command({ t: 'deputy', on: false });
  emptyField();
  for (const t of standing.values())
    if (Math.hypot(t.x - SPOT.x, t.z - SPOT.z) < CLEAR) for (const cell of t.cells) hideInstance(cell, t.id);
}

/** Waits for the models: a match fetches each one only when it first shows. */
async function legionModels(): Promise<void> {
  const files = HOST.flatMap((u) => [u.id, u.site, HOST_WEAPONS[u.id] ?? u.id]);
  files.push(...relicIds, ...Object.keys(RISE).map((id) => `${id}R`));
  for (const [id, { gear }] of Object.entries(DUTY)) files.push(id, ...gear.map((g) => g.id));
  while (files.some((id) => !hostAsset(id))) await new Promise((done) => setTimeout(done, 50));
}

class DrillLab {
  private readonly page: LabFrame<Drill>;
  private actor: Drill;
  private move = 0;
  /** Where a close camera looks. */
  private readonly at = { ...SPOT };
  private until = 0;
  private busy = false;

  constructor(drills: readonly Drill[]) {
    this.actor = drills[0];
    const shelves = [...new Set(drills.map((d) => d.shelf ?? ''))].map((name) => ({
      name,
      items: drills.filter((d) => (d.shelf ?? '') === name),
    }));
    this.page = new LabFrame(shelves, {
      look: () => this.frame(),
      again: () => this.cast(this.move),
      choose: (d) => void this.enter(d),
    });
  }

  private frame(): void {
    const { at } = this;
    const near = this.actor.moves[this.move]?.near;
    if (near) orbitAt(at.x, at.z, near * 0.18);
    else if (this.actor.focus) orbitAt(at.x, at.z, this.actor.view[1]);
    else orbitAt(SPOT.x + this.actor.view[4], SPOT.z, this.actor.view[1]);
  }

  /** Keeps a close camera on its actor, smoothly: he moves in steps of the match, not of the picture. */
  private follow(dt: number): void {
    const { at, actor } = this;
    const who = actor.focus?.() ?? (actor.moves[this.move].near ? G.hero : undefined);
    if (!who) return;
    const k = 1 - Math.exp(-dt * 8);
    at.x += (who.x - at.x) * k;
    at.z += (who.z - at.z) * k;
    this.frame();
  }

  private cast(k: number): void {
    const { near } = this.actor.moves[k];
    if (near !== this.actor.moves[this.move]?.near) orbit.r = near ?? this.actor.view[0];
    this.move = k;
    Object.assign(this.at, SPOT);
    this.frame();
    this.until = G.time + this.actor.moves[k].seconds;
    this.actor.play(k);
    markKey(this.page.moves, String(k));
  }

  async enter(next: Drill = this.page.asked()): Promise<void> {
    if (this.busy) return;
    const { page } = this;
    this.busy = page.root.inert = true;
    try {
      this.actor = next;
      const { night } = G;
      await arena();
      if (night) toggleLabNight();
      nightSnap();
      next.enter();
      this.move = 0;
      this.show(next);
      page.speed(page.rate);
      this.cast(0);
    } finally {
      this.busy = page.root.inert = false;
    }
  }

  private show(drill: Drill): void {
    const { page } = this;
    const { moves, view } = drill;
    page.show(drill);
    page.moves.replaceChildren();
    for (const [k, m] of moves.entries())
      keyed(page.moves, String(k), m.name, () => {
        if (!page.rate) page.speed(1);
        this.cast(k);
      });
    const [r, , yaw, pitch] = view;
    Object.assign(orbit, { r, yaw, pitch });
    this.frame();
    // the shadows follow the battle camera, not the orbit
    CAM.tx = SPOT.x;
    CAM.tz = SPOT.z;
    CAM.dist = CAM.tdist = r;
  }

  step(dt: number): void {
    if (this.busy) return;
    this.follow(dt);
    if (G.time >= this.until) this.cast(this.move);
    else this.actor.step?.();
  }
}

/** Down the ranks from the bosses to the helpers, then how a boss is bred. */
function legionPage(): Drill[] {
  const [bosses, others] = [true, false].map((top) => legionDrills().filter((d) => (d.shelf === '首领') === top));
  const elites = others.filter((d) => d.shelf === '精英');
  return [...bosses, ...elites, ...others.filter((d) => !elites.includes(d)), ...dutyDrills(), ...templeDrills()];
}
export async function openDrill(page: 'heroes' | 'legion'): Promise<(dt: number) => void> {
  if (page === 'legion') await legionModels();
  const drills = page === 'heroes' ? heroDrills() : legionPage();
  document.title = LAB_PAGES[page];
  const lab = new DrillLab(drills);
  await lab.enter();
  return (dt) => lab.step(dt);
}
