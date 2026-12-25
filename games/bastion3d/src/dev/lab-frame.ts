// The one template of every lab page (tools/model-lab.md). Left: the pages by side. Above: shelves, and what stands on
// the open one. Below, a row each: moves, targets, the exhibit's states, and playback in a fixed order.
import './model-lab.css';
import { interceptKeys } from '@wc3dev/input';
import { Snd } from '../audio/sound.ts';
import { LAB_PAGES, type LabPage } from '../data/lab-pages.ts';
import { SESSION } from '../hud/state.ts';
import { nightSnap } from '../weather/night-view.ts';
import { askedName } from './lab-address.ts';
import { button, toggle } from './lab-compare.ts';
import { pageLinks, type Shelf, shelfButtons } from './lab-nav.ts';
import { orbitSurface } from './lab-orbit.ts';
import { toggleLabNight } from './model-lab-fixture.ts';

type Switch = (on: boolean) => void;
interface Page<T> {
  /** The camera was dragged. */
  look(): void;
  /** The round from its beginning. */
  again(): void;
  choose(item: T): void;
  /** Sets the pace; without it the match's own. */
  pace?(s: number): void;
  /** Keys of this page alone; true when it used one. */
  key?(e: KeyboardEvent): boolean;
  effects?: Switch;
  /** Damage and kills in the corner. */
  tally?: Switch;
  /** Ranges and moments of the blows on the ground. */
  marks?: Switch;
}
const row = (): HTMLDivElement => document.createElement('div');

export class LabFrame<T extends { name: string }> {
  readonly root = document.createElement('section');
  readonly moves = row();
  readonly aims = row();
  readonly states = row();
  /** Last in the bottom row: triangles, or what the round is about. */
  readonly note = document.createElement('span');
  rate = 1;
  private readonly shelves: readonly Shelf<T>[];
  private readonly home: LabPage;
  private readonly page: Page<T>;
  private readonly marked: (now: T) => void;
  private readonly playing: HTMLButtonElement;
  private readonly half: HTMLButtonElement;
  private now: T;

  constructor(home: LabPage, shelves: readonly Shelf<T>[], page: Page<T>) {
    this.home = home;
    this.shelves = shelves;
    this.page = page;
    this.now = shelves[0].items[0];
    const { root } = this;
    root.id = 'model-lab';
    orbitSurface(root, () => page.look());
    const nav = document.createElement('nav');
    const tools = document.createElement('footer');
    root.append(nav, tools);
    pageLinks(root, home);
    this.marked = shelfButtons(nav, shelves, (item) => page.choose(item));
    const bar = row();
    tools.append(this.moves, this.aims, this.states, bar);
    this.playing = button(bar, '暂停', () => this.speed(this.rate ? 0 : 1));
    this.half = button(bar, '半速', () => this.speed(this.rate === 0.5 ? 1 : 0.5));
    button(bar, '重置', () => page.again());
    button(bar, '昼夜', () => {
      toggleLabNight();
      nightSnap();
    });
    toggle(bar, '声音', Snd.on, () => Snd.toggle());
    if (page.effects) toggle(bar, '特效', true, page.effects);
    if (page.tally) toggle(bar, '统计', true, page.tally);
    if (page.marks) toggle(bar, '判定', false, page.marks);
    bar.append(this.note);
    interceptKeys((e) => this.key(e));
  }

  private key(e: KeyboardEvent): boolean {
    if (!this.root.isConnected) return false;
    const by = e.code === 'ArrowLeft' ? -1 : e.code === 'ArrowRight' ? 1 : 0;
    if (by) {
      const items = this.shelves.flatMap((s) => s.items);
      this.page.choose(items[(items.indexOf(this.now) + by + items.length) % items.length]);
    } else if (e.code === 'Space') this.playing.click();
    else if (e.code === 'KeyR') this.page.again();
    else if (e.code === 'KeyH') this.root.classList.toggle('clean');
    else return this.page.key?.(e) ?? false;
    return true;
  }
  /** Its controls on the screen, at full pace; or off it. */
  enter(): void {
    document.body.append(this.root);
    this.speed(1);
  }
  leave(): void {
    this.root.remove();
  }
  speed(s: number): void {
    this.rate = s;
    if (this.page.pace) this.page.pace(s);
    else SESSION.speed = s;
    this.playing.textContent = s ? '暂停' : '播放';
    this.half.setAttribute('aria-pressed', String(s === 0.5));
  }
  /** The exhibit in view. */
  show(item: T): void {
    this.now = item;
    this.marked(item);
  }
  /** What the address names, an exhibit or a shelf; else the first. */
  asked(): T {
    const name = askedName();
    const items = this.shelves.flatMap((s) => s.items);
    // a page may bear the name of one of its halls
    if (name === LAB_PAGES[this.home]) return items[0];
    return (
      items.find((i) => i.name === name) ?? (this.shelves.find((s) => s.name === name) ?? this.shelves[0]).items[0]
    );
  }
  triangles(n: number): void {
    const text = `${Math.round(n).toLocaleString('zh-CN')} 面`;
    if (this.note.textContent !== text) this.note.textContent = text;
    this.note.title = '当前显示的模型的三角面，不含场景、阴影和特效';
  }
}
/** A button that `markKey` finds by its key. */
export function keyed(host: HTMLElement, key: string, name: string, run: () => void, note = ''): void {
  const b = button(host, name, run);
  b.dataset.key = key;
  b.title = note;
}
export function markKey(host: HTMLElement, key: string): void {
  for (const b of host.children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.key === key));
}
