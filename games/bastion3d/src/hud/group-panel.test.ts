// A 60-soldier selection re-renders no cell while health is unchanged; the HUD tick builds no per-soldier closures.
import { h, render } from 'preact';
import { describe, expect, it, vi } from 'vitest';
import type { Building } from '../buildings/buildings.ts';
import { BDEF } from '../data/buildings.ts';
import { UDEF } from '../data/units.ts';
import type { Soldier } from '../units/units.ts';

const iconRenders = vi.hoisted(() => ({ n: 0, frames: [] as unknown[] }));
vi.mock('./icons/icon.tsx', () => ({
  Icon: (p: { frame?: unknown }) => {
    iconRenders.n++;
    iconRenders.frames.push(p.frame);
    return null;
  },
}));

vi.mock('./actions.ts', () => ({
  focusKind: () => {},
  selectKind: () => {},
  selectUnit: () => {},
  focusGame: () => {},
}));
vi.mock('./garrison-actions.ts', () => ({ unloadOne: () => {}, unloadAll: () => {} }));
vi.mock('./hero-panel.tsx', () => ({ HeroPanel: () => null }));
vi.mock('../render/camera.ts', () => ({ input: { pointer: {} } }));
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {} }));
vi.stubGlobal('location', { hash: '', search: '' });
const { UnitsPanel } = await import('./unit-panel.tsx');
const { BuildingsPanel } = await import('./sel-panel.tsx');

/** Just enough DOM for preact to mount and patch: elements, text, attributes, children. */
class FakeNode {
  childNodes: FakeNode[] = [];
  parentNode: FakeNode | null = null;
  style: Record<string, unknown> = {
    setProperty(this: Record<string, unknown>, k: string, v: string) {
      this[k] = v;
    },
  };
  data = '';
  nodeType: number;
  nodeName: string;
  constructor(nodeType: number, nodeName = '') {
    this.nodeType = nodeType;
    this.nodeName = nodeName;
  }
  get localName(): string {
    return this.nodeName.toLowerCase();
  }
  get firstChild(): FakeNode | null {
    return this.childNodes[0] ?? null;
  }
  get nextSibling(): FakeNode | null {
    const i = this.parentNode ? this.parentNode.childNodes.indexOf(this) : -1;
    return i < 0 ? null : (this.parentNode?.childNodes[i + 1] ?? null);
  }
  insertBefore(n: FakeNode, ref: FakeNode | null): FakeNode {
    n.parentNode?.removeChild(n);
    const i = ref ? this.childNodes.indexOf(ref) : -1;
    this.childNodes.splice(i < 0 ? this.childNodes.length : i, 0, n);
    n.parentNode = this;
    return n;
  }
  appendChild(n: FakeNode): FakeNode {
    return this.insertBefore(n, null);
  }
  removeChild(n: FakeNode): FakeNode {
    this.childNodes.splice(this.childNodes.indexOf(n), 1);
    n.parentNode = null;
    return n;
  }
  remove(): void {
    this.parentNode?.removeChild(this);
  }
  setAttribute(): void {}
  removeAttribute(): void {}
  addEventListener(): void {}
  removeEventListener(): void {}
  set nodeValue(v: string) {
    this.data = v;
  }
}
Object.assign(globalThis, {
  document: {
    createElement: (n: string) => new FakeNode(1, n.toUpperCase()),
    createElementNS: (_ns: string, n: string) => new FakeNode(1, n),
    createTextNode: (t: string) => Object.assign(new FakeNode(3, '#text'), { data: t }),
  },
});

const KINDS = Object.values(UDEF).filter((d) => !d.hero);
const soldier = (id: number, hp: number): Soldier =>
  ({ id, def: KINDS[id % 2], hp, alive: true }) as unknown as Soldier;

describe('UnitsPanel cells', () => {
  const units = Array.from({ length: 60 }, (_, i) => soldier(i + 1, 100));
  for (const u of units) u.hp = u.def.hp;
  const root = new FakeNode(1, 'DIV');
  const show = (): void => render(h(UnitsPanel, { units }), root as unknown as HTMLElement);

  it('renders every cell once, then none while health is unchanged', () => {
    iconRenders.n = 0;
    show();
    expect(iconRenders.n).toBe(60);
    iconRenders.n = 0;
    show();
    expect(iconRenders.n).toBe(0);
  });

  it('re-renders only the cell whose health bar moved a step', () => {
    units[3].hp -= units[3].def.hp * 0.2;
    iconRenders.n = 0;
    show();
    expect(iconRenders.n).toBe(1);
    units[4].hp -= units[4].def.hp * 0.001;
    iconRenders.n = 0;
    show();
    expect(iconRenders.n).toBe(0);
  });

  it('renders no cell over 1000 unchanged ticks', () => {
    iconRenders.n = 0;
    for (let i = 0; i < 1000; i++) show();
    expect(iconRenders.n).toBe(0);
  });
});

describe('group frames', () => {
  const root = new FakeNode(1, 'DIV');
  const mount = (c: unknown): string[] => {
    iconRenders.frames.length = 0;
    render(c as ReturnType<typeof h>, root as unknown as HTMLElement);
    return iconRenders.frames.map(String);
  };

  it('cells are plain portraits: the stylesheet draws one frame for every kind', () => {
    const bs = [1, 2].map(
      (id) => ({ id, def: BDEF.wall, hp: 10, mhp: 10, queue: [], st: {}, garN: 0 }) as unknown as Building,
    );
    expect(mount(h(BuildingsPanel, { bs }))).toEqual(['undefined', 'undefined']);
    const us = [soldier(1, 10), soldier(2, 10)];
    for (const u of us) u.hp = u.def.hp;
    expect(mount(h(UnitsPanel, { units: us }))).toEqual(['undefined', 'undefined']);
  });
});

describe('BuildingsPanel cells', () => {
  const walls = [1, 2].map(
    (id) => ({ id, def: BDEF.wall, hp: 10, mhp: 10, queue: [], st: {}, garN: 0 }) as unknown as Building,
  );
  const root = new FakeNode(1, 'DIV');
  const show = (): void => render(h(BuildingsPanel, { bs: walls }), root as unknown as HTMLElement);
  const text = (n: FakeNode): string => n.data + n.childNodes.map(text).join('');

  it('shows the upgraded wall after def changes in place', () => {
    show();
    expect(text(root)).toContain(`${BDEF.wall.name} 2`);
    iconRenders.n = 0;
    for (const w of walls) w.def = BDEF.swall;
    show();
    expect(iconRenders.n).toBe(2);
    expect(text(root)).toContain(`${BDEF.swall.name} 2`);
    expect(text(root)).not.toContain(`${BDEF.wall.name} 2`);
    iconRenders.n = 0;
    show();
    expect(iconRenders.n).toBe(0);
  });
});
