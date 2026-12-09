// Ground loot nameplates (ARPG / Legend-of-Mir style): high-grade drops (Blue+, Set, Legendary, Cursed or hovered)
// automatically display iconic plates above their pillars; holding Alt reveals every drop. Pooled DOM + anti-overlap.
import { render } from 'preact';
import { input, overlayOpen, toScreen } from './camera.ts';
import { LOOT_VIEW as V } from './data/view.ts';
import { type Drop, G } from './game-state.ts';
import { gearLook } from './gear.ts';
import { LootPlate } from './hud/loot-plate.tsx';
import { SESSION } from './hud/state.ts';
import { LOOT_STYLE as S } from './loot-geo.ts';
import { stackLootLabels } from './loot-label-layout.ts';
import { LOOT_SHOW } from './loot-view.ts';
import { lootBeamShown } from './prefs.ts';

interface Label {
  el: HTMLDivElement;
  id: number;
  hover: boolean;
  x: number;
  y: number;
}

const layer = document.createElement('div');
layer.id = 'loot-names';
layer.className = 'hud';
document.body.insertBefore(layer, document.getElementById('hud'));

const pool: Label[] = [];
const picks: Drop[] = [];
const xs = new Float32Array(V.max);
const ys = new Float32Array(V.max);
const order = new Int32Array(V.max);
let shown = 0;

function label(i: number): Label {
  if (i === pool.length) {
    const el = document.createElement('div');
    layer.append(el);
    pool.push({ el, id: -1, hover: false, x: Number.NaN, y: Number.NaN });
  }
  return pool[i] as Label;
}

const platePriority = (d: Drop): number =>
  (d.id === LOOT_SHOW.hover ? 100 : 0) + (d.gear.set ? 45 : d.gear.q * 10) + (d.gear.curse ? 3 : 0);

const autoShown = (d: Drop): boolean =>
  d.id === LOOT_SHOW.hover || !!d.gear.set || !!d.gear.curse || d.gear.q >= S.autoLabelMin;

function collect(all: boolean): number {
  picks.length = 0;
  const drops = G.loot.drops;
  for (let k = 0; k < drops.length; k++) {
    const d = drops[k] as Drop;
    if (!lootBeamShown(d.gear.q) && d.id !== LOOT_SHOW.hover) continue;
    if (!all && !autoShown(d)) continue;
    picks.push(d);
  }
  const cap = all ? V.max : S.autoLabelMax;
  if (picks.length > cap) {
    picks.sort((a, b) => platePriority(b) - platePriority(a));
    picks.length = cap;
  }
  return picks.length;
}

function put(i: number, d: Drop, x: number, y: number): void {
  const l = label(i);
  const hov = d.id === LOOT_SHOW.hover;
  if (l.id !== d.id) {
    l.id = d.id;
    l.hover = hov;
    const look = gearLook(d.gear);
    l.el.className = `ln ${look}${d.gear.curse ? ' cursed' : ''}${hov ? ' hover' : ''}`;
    render(LootPlate({ gear: d.gear }), l.el);
  } else if (l.hover !== hov) {
    l.hover = hov;
    l.el.classList.toggle('hover', hov);
  }
  if (l.el.hidden) l.el.hidden = false;
  if (l.x === x && l.y === y) return;
  l.x = x;
  l.y = y;
  l.el.style.translate = `${x}px ${y}px`;
}

/** Per frame: projects visible ground loot plates, stacks overlapping plates cleanly and hides behind overlays. */
export function lootLabelsUpdate(): void {
  let n = 0;
  if (SESSION.started && !overlayOpen()) {
    const count = collect(input.held('names'));
    const maxY = innerHeight - 190;
    for (let k = 0; k < count && n < V.max; k++) {
      const d = picks[k] as Drop;
      const [sx, sy, sz] = toScreen(d.x, V.labelY, d.z);
      if (sz > 1 || sx < -80 || sx > innerWidth + 80 || sy < 48 || sy > maxY) continue;
      picks[n] = d;
      xs[n] = Math.round(sx);
      ys[n] = Math.round(sy);
      n++;
    }
    if (n > 1) stackLootLabels(xs, ys, n, S.labelStackW, S.labelStackH, order);
    for (let i = 0; i < n; i++) put(i, picks[i] as Drop, xs[i] as number, ys[i] as number);
  }
  for (let i = n; i < shown; i++) (pool[i] as Label).el.hidden = true;
  shown = n;
}
