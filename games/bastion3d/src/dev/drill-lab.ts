// The lab pages of the two armies: each on parade with its buildings behind it, and each piece by itself playing its
// moves in a running match. Blows, camera shake and the short hold of the picture are the match's own.

import { BDEF } from '../data/buildings.ts';
import { HOST } from '../data/legion.ts';
import { CAMPS_ON_PARADE, type Paraded, type ParadeRow } from '../data/parade.ts';
import { CAM } from '../render/camera.ts';
import { G } from '../sim/game-state.ts';
import { nightSnap } from '../weather/night-view.ts';
import { type Drill, SPOT } from './drill-fixture.ts';
import { dutyDrills } from './duty-drill-fixture.ts';
import { heroDrills } from './hero-drill-fixture.ts';
import { houseFiles } from './lab-files.ts';
import { keyed, LabFrame, markKey } from './lab-frame.ts';
import { type Named, NameTags } from './lab-names.ts';
import type { Shelf } from './lab-nav.ts';
import { orbit, orbitAt } from './lab-orbit.ts';
import { nextPicture } from './lab-picture.ts';
import { openPlain, type Visit } from './lab-visit.ts';
import { legionDrills } from './legion-drill-fixture.ts';
import { toggleLabNight } from './model-lab-fixture.ts';
import { campParade, zoneParade } from './parade-fixture.ts';
import { postDrills } from './post-drill-fixture.ts';
import { templeDrills } from './temple-drill-fixture.ts';

type Side = keyof typeof CAMPS_ON_PARADE;

/** Where the name of a post hangs. */
function tagged(p: Paraded): Named {
  const high = (): number => {
    if ('host' in p) return HOST.find((h) => h.id === p.host)?.height ?? 3;
    if ('enemy' in p) return p.rank === 'father' ? 9.2 : p.enemy === 'boss' ? 5.4 : 2.7;
    return 2.3;
  };
  const top = 'building' in p ? (BDEF[p.building] as { h?: number }).h : undefined;
  return { name: p.name, x: p.x, z: p.z, top: (top ?? high()) + 0.5 };
}

/** The name of a row, off its left end. */
function titled({ name, posts }: ParadeRow): Named {
  const left = posts.reduce((a, p) => (p.x < a.x ? p : a));
  return { name, x: left.x - 7, z: left.z, top: 1 };
}

class DrillLab {
  private readonly page: LabFrame<Drill>;
  private readonly tags: NameTags;
  private actor: Drill;
  private move = 0;
  /** Where a close camera looks. */
  private readonly at = { ...SPOT };
  private until = 0;
  private busy = false;

  constructor(side: Side, shelves: readonly Shelf<Drill>[]) {
    this.actor = shelves[0].items[0];
    this.page = new LabFrame(side, shelves, {
      look: () => this.frame(),
      again: () => this.cast(this.move),
      choose: (d) => void this.show(d),
    });
    const drills = shelves.flatMap((s) => s.items);
    this.tags = new NameTags(this.page.root, (name) => {
      const d = shelves.find((s) => s.name === name)?.items[0] ?? drills.find((x) => x.name === name);
      if (d) void this.show(d);
    });
  }

  private frame(): void {
    const { at, actor } = this;
    const { near, out } = actor.moves[this.move] ?? {};
    const spot = actor.plain ?? SPOT;
    if (near) orbitAt(at.x, at.z, near * 0.18);
    else if (actor.focus) orbitAt(at.x, at.z, actor.view[1]);
    else orbitAt(spot.x + (out ? out * 0.26 : actor.view[4]), spot.z, actor.view[1]);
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
    const { near, out } = this.actor.moves[k];
    const last = this.actor.moves[this.move];
    if (near !== last?.near || out !== last?.out) orbit.r = near ?? out ?? this.actor.view[0];
    this.move = k;
    Object.assign(this.at, SPOT);
    this.frame();
    this.until = G.time + this.actor.moves[k].seconds;
    this.actor.play(k);
    markKey(this.page.moves, String(k));
  }

  private async show(next: Drill): Promise<void> {
    if (this.busy) return;
    const { page } = this;
    this.busy = page.root.inert = true;
    try {
      await nextPicture(() => this.enact(next));
    } finally {
      this.busy = page.root.inert = false;
    }
  }
  private async enact(next: Drill): Promise<void> {
    const { page } = this;
    this.actor = next;
    const { night } = G;
    await openPlain();
    if (night) toggleLabNight();
    nightSnap();
    next.enter();
    this.move = 0;
    this.present(next);
    page.speed(page.rate);
    this.cast(0);
  }

  private present(drill: Drill): void {
    const { page } = this;
    const { moves, view, posts = [], zones } = drill;
    page.show(drill);
    this.tags.show(zones ? zones.map(titled) : posts.map(tagged));
    page.moves.replaceChildren();
    if (!drill.plain)
      for (const [k, m] of moves.entries())
        keyed(page.moves, String(k), m.name, () => {
          if (!page.rate) page.speed(1);
          this.cast(k);
        });
    const [r, , yaw, pitch] = view;
    Object.assign(orbit, { r, yaw, pitch });
    this.frame();
    // the shadows follow the battle camera, not the orbit
    const { x, z } = drill.plain ?? SPOT;
    CAM.tx = x;
    CAM.tz = z;
    CAM.dist = CAM.tdist = r;
  }

  async enter(): Promise<void> {
    this.page.enter();
    await this.show(this.page.asked());
  }
  leave(): void {
    this.page.leave();
  }
  turn(): void {
    void this.show(this.page.asked());
  }
  step(dt: number): void {
    if (this.busy) return;
    this.follow(dt);
    this.tags.draw();
    if (G.time >= this.until) this.cast(this.move);
    else this.actor.step?.();
  }
}

/** The parade, then shelf by shelf its row and each piece of it; how a boss is bred comes last. */
function campShelves(side: Side): Shelf<Drill>[] {
  const camp = CAMPS_ON_PARADE[side];
  const own = side === 'human' ? heroDrills() : [...legionDrills(), ...dutyDrills()];
  const shelves = camp.zones.map((zone) => {
    const single = [...own, ...postDrills(zone)];
    // in the order they stand in, each once
    const items = zone.posts.flatMap((p) => single.find((d) => d.name === p.name) ?? []);
    return { name: zone.name, items: [zoneParade(zone), ...new Set(items)] };
  });
  const bred = side === 'legion' ? [{ name: '培育出场', items: templeDrills() }] : [];
  return [{ name: '全景', items: [campParade(camp)] }, ...shelves, ...bred];
}
export async function openCamp(side: Side): Promise<Visit> {
  if (side === 'legion') await houseFiles('legion');
  return new DrillLab(side, campShelves(side));
}
