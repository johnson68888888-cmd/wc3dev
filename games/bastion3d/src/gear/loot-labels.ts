// Ground loot nameplates (ARPG / Legend-of-Mir style): high-grade drops (Blue+, Set, Legendary, Cursed or hovered)
// automatically display iconic plates above their pillars; holding Alt reveals every drop.
// Stability: DOM nodes stay bound by drop.id, on-screen drops are stacked in invariant (tier DESC, id ASC) order using
// real cached widths + horizontal hysteresis, and vertical stack offsets ease smoothly while pillar anchors stay 0-lag.
import { render } from 'preact';
import { LOOT_PEEK, lootShown } from '../app/prefs.ts';
import { LOOT_VIEW as V } from '../data/view.ts';
import { LootPlate } from '../hud/loot-plate.tsx';
import { SESSION } from '../hud/state.ts';
import { overlayOpen, toScreen } from '../render/camera.ts';
import { type Drop, G } from '../sim/game-state.ts';
import { gearLook } from './gear.ts';
import { LOOT_STYLE as S } from './loot-geo.ts';
import { keepTop, stackLootLabels } from './loot-label-layout.ts';
import { LOOT_SHOW } from './loot-view.ts';

interface Label {
  el: HTMLDivElement;
  id: number;
  hover: boolean;
  w: number;
  offY: number;
  fresh: boolean;
  gen: number;
  x: number;
  y: number;
}

const EDGE_X = 140;
const EDGE_TOP = -60;
const EDGE_BOT_PAD = 120;
const CONSOLE_H = 190;
const HYST_X = 12;
const GAP_X = 6;
const FALLBACK_W = 132;
const EASE_RATE = 24;

const layer = document.createElement('div');
layer.id = 'loot-names';
layer.className = 'hud';
document.body.insertBefore(layer, document.getElementById('hud'));

const active = new Map<number, Label>();
const free: Label[] = [];
const picks: Drop[] = [];
const pickedLabels: Label[] = [];
const freshMeasure: Label[] = [];
const xs = new Float32Array(V.max);
const ys = new Float32Array(V.max);
const baseY = new Float32Array(V.max);
const ws = new Float32Array(V.max);
const pads = new Float32Array(V.max);
/** per picks index: the plate's claim to a place when more want one than fit (quality, then near the centre) */
const rank = new Float64Array(V.max);
let frameGen = 0;

/** Strictly invariant stack priority (never depends on hover, screen coords or camera movement). */
const plateTier = (d: Drop): number => (d.gear.set ? 45 : d.gear.q * 10) + (d.gear.curse ? 3 : 0);
const byStableOrder = (a: Drop, b: Drop): number => plateTier(b) - plateTier(a) || a.id - b.id;
const autoShown = (d: Drop): boolean =>
  d.id === LOOT_SHOW.hover || !!d.gear.set || !!d.gear.curse || d.gear.q >= S.autoLabelMin;

function acquire(d: Drop): Label {
  const existing = active.get(d.id);
  if (existing) {
    existing.gen = frameGen;
    return existing;
  }
  const l: Label = free.pop() ?? createLabel();
  l.id = d.id;
  l.hover = d.id === LOOT_SHOW.hover;
  l.offY = 0;
  l.fresh = true;
  l.gen = frameGen;
  l.x = Number.NaN;
  l.y = Number.NaN;
  const look = gearLook(d.gear);
  l.el.className = `ln ${look}${d.gear.curse ? ' cursed' : ''}${l.hover ? ' hover' : ''}`;
  render(LootPlate({ gear: d.gear, dropId: d.id }), l.el);
  l.el.hidden = false;
  freshMeasure.push(l);
  active.set(d.id, l);
  return l;
}

function createLabel(): Label {
  const el = document.createElement('div');
  layer.append(el);
  return { el, id: -1, hover: false, w: FALLBACK_W, offY: 0, fresh: true, gen: 0, x: Number.NaN, y: Number.NaN };
}

/** Screen distance² of (sx, sy) from the centre of the battlefield view, capped below NEAR_SPAN. */
const NEAR_SPAN = 1e8;
function nearness(sx: number, sy: number): number {
  const dx = sx - innerWidth / 2;
  const dy = sy - (innerHeight - CONSOLE_H) / 2;
  return Math.min(dx * dx + dy * dy, NEAR_SPAN - 1);
}

/** Collects the plates to draw: the filter's drops on screen (Alt: all of them); auto-shown ones are capped at
 *  autoLabelMax, the best quality first, then the nearest to the view centre, the hovered one always kept. */
function collectVisible(all: boolean): number {
  picks.length = 0;
  const drops = G.loot.drops;
  const maxY = innerHeight - CONSOLE_H + EDGE_BOT_PAD;
  for (let k = 0; k < drops.length && picks.length < V.max; k++) {
    const d = drops[k] as Drop;
    const isHov = d.id === LOOT_SHOW.hover;
    if ((!lootShown(d.gear.q, all) && !isHov) || (!all && !autoShown(d))) continue;
    const [sx, sy, sz] = toScreen(d.x, V.labelY, d.z);
    if (sz > 1 || sx < -EDGE_X || sx > innerWidth + EDGE_X || sy < EDGE_TOP || sy > maxY) continue;
    rank[picks.length] = isHov ? Number.POSITIVE_INFINITY : plateTier(d) * NEAR_SPAN - nearness(sx, sy);
    picks.push(d);
  }
  if (!all) keepTop(picks, rank, S.autoLabelMax);
  picks.sort(byStableOrder);
  return picks.length;
}

function releaseIfStale(l: Label, id: number): void {
  if (l.gen === frameGen) return;
  l.el.hidden = true;
  l.id = -1;
  active.delete(id);
  free.push(l);
}

/** Frees labels not placed this frame (Map.forEach: no entry arrays per frame; deleting the current key is allowed). */
function releaseStale(): void {
  active.forEach(releaseIfStale);
}

function placeLabel(l: Label, d: Drop, x: number, targetY: number, anchorY: number, ease: number): void {
  const hov = d.id === LOOT_SHOW.hover;
  if (l.hover !== hov) {
    l.hover = hov;
    l.el.classList.toggle('hover', hov);
  }
  const wantOff = targetY - anchorY;
  if (l.fresh) {
    l.offY = wantOff;
    l.fresh = false;
  } else {
    const diff = wantOff - l.offY;
    l.offY = Math.abs(diff) < 0.25 ? wantOff : l.offY + diff * ease;
  }
  const rx = Math.round(x * 2) / 2;
  const ry = Math.round((anchorY + l.offY) * 2) / 2;
  if (l.x === rx && l.y === ry) return;
  l.x = rx;
  l.y = ry;
  l.el.style.translate = `${rx}px ${ry}px`;
}

function measureFresh(): void {
  for (let i = 0; i < freshMeasure.length; i++) {
    const l = freshMeasure[i] as Label;
    l.w = Math.max(72, Math.ceil(l.el.getBoundingClientRect().width) + GAP_X) || FALLBACK_W;
  }
}

function layoutVisible(dt: number): void {
  const n = collectVisible(LOOT_PEEK.all);
  pickedLabels.length = n;
  freshMeasure.length = 0;
  for (let i = 0; i < n; i++) {
    const d = picks[i] as Drop;
    const [sx, sy] = toScreen(d.x, V.labelY, d.z);
    const l = acquire(d);
    pickedLabels[i] = l;
    xs[i] = sx;
    ys[i] = sy;
    baseY[i] = sy;
    pads[i] = l.offY < -1 ? HYST_X : 0;
  }
  measureFresh();
  for (let i = 0; i < n; i++) ws[i] = (pickedLabels[i] as Label).w;
  if (n > 1) stackLootLabels(xs, ys, ws, pads, n, S.labelStackH);
  const ease = dt > 0 ? 1 - Math.exp(-Math.min(0.1, dt) * EASE_RATE) : 1;
  for (let i = 0; i < n; i++)
    placeLabel(pickedLabels[i] as Label, picks[i] as Drop, xs[i] as number, ys[i] as number, baseY[i] as number, ease);
}

/** Per frame: projects visible ground loot plates, stacks overlapping plates stably and eases stack shifts. */
export function lootLabelsUpdate(dt: number): void {
  frameGen++;
  if (SESSION.started && !overlayOpen()) layoutVisible(dt);
  releaseStale();
}
