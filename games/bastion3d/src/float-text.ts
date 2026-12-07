// Floating combat text (WC3): a pool of DOM labels over the battlefield that rise and fade above a hit.
import { toScreen } from './camera.ts';
import { FLOAT_TEXT } from './data/view.ts';

/** Label looks (style/float-text.css): an ordinary hit, a crit, a dodge. */
export type FloatKind = 'hit' | 'crit' | 'miss';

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
  l.dx = ((next % FLOAT_TEXT.fan) - (FLOAT_TEXT.fan - 1) / 2) * FLOAT_TEXT.fanPx;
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
  l.life = kind === 'crit' ? FLOAT_TEXT.critLife : FLOAT_TEXT.life;
  l.el.textContent = text;
  l.el.className = `ft ${kind}`;
  l.el.hidden = false;
}

/** Per display frame (real time, so labels finish while paused): rise, fade, follow the camera. */
export function floatsUpdate(dt: number): void {
  for (const l of pool) {
    if (l.el.hidden) continue;
    l.age += dt;
    const [sx, sy, d] = toScreen(l.x, l.y + l.age * FLOAT_TEXT.rise, l.z);
    if (l.age >= l.life || d > 1) {
      l.el.hidden = true;
      continue;
    }
    l.el.style.transform = `translate(${(sx + l.dx).toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -100%)`;
    l.el.style.opacity = (1 - (l.age / l.life) ** 2).toFixed(2);
  }
}
