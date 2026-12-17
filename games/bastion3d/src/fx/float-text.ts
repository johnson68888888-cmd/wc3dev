// Floating combat text (WC3): a pool of DOM labels over the battlefield that rise and fade above a hit; hits on one
// target add up in one label, labels on a crowd take spread slots.

import { FLOAT_TEXT } from '../data/float-text.ts';
import { toScreen } from '../render/camera.ts';
import {
  type FloatKind,
  type FloatShown,
  type FloatSlot,
  floatColor,
  floatDamageText,
  floatDone,
  floatFreeSlot,
  floatHeight,
  floatLife,
  floatMergeInto,
  floatScale,
  floatShow,
} from './float-text-logic.ts';

interface Label extends FloatSlot {
  el: HTMLElement;
  y: number;
  life: number;
  side: boolean;
  /** damage summed over the merged hits */
  v: number;
  shown: FloatShown;
}

const layer = document.createElement('div');
layer.id = 'floats';
layer.className = 'hud';
document.body.insertBefore(layer, document.getElementById('hud'));
const pool: Label[] = [];
let next = 0;

function label(): Label {
  if (pool.length < FLOAT_TEXT.max) {
    const el = document.createElement('span');
    layer.append(el);
    pool.push({
      el,
      live: false,
      key: -1,
      kind: 'hit',
      x: 0,
      y: 0,
      z: 0,
      age: 0,
      life: 0,
      side: false,
      v: 0,
      slot: 0,
      shown: { x: Number.NaN, y: Number.NaN, op: Number.NaN },
    });
  }
  const l = pool[next % pool.length];
  next = (next + 1) % FLOAT_TEXT.max;
  return l;
}

/** Sets the label's damage colour and size, or clears them (`type` undefined). */
function paint(l: Label, type: number | undefined): void {
  if (type === undefined) {
    l.el.style.removeProperty('--c');
    l.el.style.removeProperty('--s');
  } else {
    l.el.style.setProperty('--c', floatColor(type));
    l.el.style.setProperty('--s', `${floatScale(l.v, type) * (l.side ? 0.65 : l.kind === 'crit' ? 0.8 : 1)}`);
  }
}

/** Shows `text` rising from `y` m above the ground at (x, z). `key`: the struck target; a damage hit (`type` set) on
 *  a target whose label is still young adds `v` to that label instead. */
export function floatText(
  x: number,
  y: number,
  z: number,
  text: string,
  kind: FloatKind,
  v = 0,
  type?: number,
  target = -1,
  side = false,
): void {
  const key = side ? target * 2 + 1 : target * 2;
  const m = type === undefined ? -1 : floatMergeInto(pool, key, kind);
  if (m >= 0) {
    const l = pool[m];
    l.v += v;
    l.life = Math.max(l.life, l.age + (side ? 0.43 : floatLife(kind)));
    l.el.textContent = floatDamageText(l.v, kind);
    paint(l, type);
    return;
  }
  const slot = floatFreeSlot(pool, x, z);
  const l = label();
  l.live = true;
  l.side = side;
  l.key = key;
  l.kind = kind;
  l.slot = slot;
  l.x = x;
  l.y = y + FLOAT_TEXT.y;
  l.z = z;
  l.age = 0;
  l.life = side ? 0.43 : floatLife(kind);
  l.v = v;
  l.shown.x = Number.NaN;
  l.shown.y = Number.NaN;
  l.shown.op = Number.NaN;
  l.el.textContent = text;
  l.el.className = `ft ${kind}`;
  paint(l, type);
  l.el.hidden = false;
}

/** Per display frame (real time, so labels finish while paused): rise, fade, follow the camera. */
export function floatsUpdate(dt: number): void {
  for (const l of pool) {
    if (!l.live) continue;
    l.age += dt;
    const [sx, sy, d] = toScreen(l.x, floatHeight(l.y, l.age), l.z);
    if (floatDone(l.age, l.life, d)) {
      l.live = false;
      l.el.hidden = true;
      continue;
    }
    floatShow(l.shown, l.el.style, sx, sy, l.slot, l.age, l.life);
  }
}
