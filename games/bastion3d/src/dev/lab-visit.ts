// Going from one lab page to another without leaving the document: the engine starts once, a page's models are read on
// its first visit, and what it built stays for the next. The address names the page or one of its exhibits.
import { hideInstance } from '@wc3dev/render';
import type { Object3D } from 'three/webgpu';
import { BLD } from '../buildings/buildings.ts';
import { LAB_PAGES, type LabPage } from '../data/lab-pages.ts';
import type { MapSpec } from '../data/map.ts';
import { scorchReset } from '../fire/scorch-view.ts';
import { SESSION } from '../hud/state.ts';
import { standing } from '../trees/tree-fall.ts';
import { siteMap, siteUpdate } from '../world/site.ts';
import { freshGround } from './ground-fixture.ts';
import { askedName, pageOf } from './lab-address.ts';
import { nextPicture } from './lab-picture.ts';
import { emptyPlain, FIELD_MAP, onPlain } from './sky/field-fixture.ts';

export interface Visit {
  /** On its way in, each time: its field, then the exhibit the address names. */
  enter(): Promise<void>;
  /** On its way out: nothing of it stays in the picture. */
  leave(): void;
  /** Another exhibit of the open page. */
  turn(): void;
  step(dt: number): void;
}
type Pages = Readonly<Record<LabPage, () => Promise<Visit>>>;

const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));
/** The same with the ground that `open` names bare: no trees, no needles where they stood; `empty` clears the rest. */
export async function openGround(
  map: MapSpec,
  open: (x: number, z: number) => boolean,
  empty: () => void,
): Promise<void> {
  await freshGround(map);
  for (const t of standing.values()) if (open(t.x, t.z)) for (const cell of t.cells) hideInstance(cell, t.id);
  empty();
  siteMap();
  siteUpdate(BLD);
  scorchReset();
}

interface Lab {
  readonly page: { enter(): void; leave(): void };
  open(): void;
  step(dt: number): void;
}
interface Grounds {
  all: Object3D;
  lab: Lab;
  ground: () => Promise<void>;
}
/** A page that hangs its own things on `all` and lays its own ground. */
export const groundVisit = (v: Grounds): Visit => ({
  async enter() {
    await v.ground();
    v.all.visible = true;
    v.lab.page.enter();
    v.lab.open();
  },
  leave() {
    v.all.visible = false;
    v.lab.page.leave();
  },
  turn: () => v.lab.open(),
  step: (dt) => v.lab.step(dt),
});

export const openPlain = (): Promise<void> => openGround(FIELD_MAP, onPlain, emptyPlain);
/** A page on the plain. */
export const plainVisit = (all: Object3D, lab: Lab): Visit => groundVisit({ all, lab, ground: openPlain });

/** Opens the page of the address, and every later one. Returns what runs each frame. */
export async function visitLab(pages: Pages): Promise<(dt: number) => void> {
  const visits = new Map<LabPage, Visit>();
  const sign = document.createElement('div');
  sign.id = 'lab-wait';
  let now: Visit | undefined;
  let open: LabPage | undefined;
  let busy = false;
  async function change(page: LabPage): Promise<void> {
    sign.textContent = `正在前往 ${LAB_PAGES[page]}`;
    document.body.append(sign);
    await frame();
    await nextPicture(() => enter(page));
    sign.remove();
  }
  async function enter(page: LabPage): Promise<void> {
    now?.leave();
    now = undefined;
    // the page behind stands still while the next one is made
    SESSION.speed = 1;
    let next = visits.get(page);
    if (!next) {
      next = await pages[page]();
      visits.set(page, next);
    }
    await next.enter();
    document.title = LAB_PAGES[page];
    open = page;
    now = next;
  }
  async function go(): Promise<void> {
    if (busy) return;
    busy = true;
    try {
      // a click while a page was on its way counts once it is there
      for (let page = pageOf(askedName()); page !== open; page = pageOf(askedName())) await change(page);
    } finally {
      busy = false;
    }
  }
  addEventListener('hashchange', () => {
    if (!busy && pageOf(askedName()) === open) now?.turn();
    else void go();
  });
  await go();
  return (dt) => now?.step(dt);
}
