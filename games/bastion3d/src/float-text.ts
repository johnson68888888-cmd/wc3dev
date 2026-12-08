// Floating combat text (WC3): a pool of DOM labels over the battlefield that rise and fade above a hit.
import { toScreen } from './camera.ts';
import { FLOAT_TEXT } from './data/view.ts';
import {
  type FloatKind,
  fanOffset,
  floatDone,
  floatHeight,
  floatLife,
  floatOpacity,
  floatTransform,
} from './float-text-logic.ts';

interface Label {
  el: HTMLElement;
  x: number;
  y: number;
  z: number;
  age: number;
  life: number;
  /** sideways nudge, px: labels at one spot fan out instead of stacking */
  dx: number;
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
    pool.push({ el, x: 0, y: 0, z: 0, age: 0, life: 0, dx: 0 });
  }
  const l = pool[next % pool.length];
  l.dx = fanOffset(next);
  next = (next + 1) % FLOAT_TEXT.max;
  return l;
}

/** Shows `text` rising from `y` m above the ground at (x, z). */
export function floatText(x: number, y: number, z: number, text: string, kind: FloatKind): void {
  const l = label();
  l.x = x;
  l.y = y + FLOAT_TEXT.y;
  l.z = z;
  l.age = 0;
  l.life = floatLife(kind);
  l.el.textContent = text;
  l.el.className = `ft ${kind}`;
  l.el.hidden = false;
}

/** Per display frame (real time, so labels finish while paused): rise, fade, follow the camera. */
export function floatsUpdate(dt: number): void {
  for (const l of pool) {
    if (l.el.hidden) continue;
    l.age += dt;
    const [sx, sy, d] = toScreen(l.x, floatHeight(l.y, l.age), l.z);
    if (floatDone(l.age, l.life, d)) {
      l.el.hidden = true;
      continue;
    }
    l.el.style.transform = floatTransform(sx, sy, l.dx);
    l.el.style.opacity = floatOpacity(l.age, l.life);
  }
}
