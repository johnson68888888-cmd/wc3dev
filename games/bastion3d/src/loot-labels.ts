// Alt held (WC3): a name label in its quality colour over every item on the ground whose light beam is shown (the
// beam filter setting). A pool of DOM labels; text and position are written only when they change.
import { input, toScreen } from './camera.ts';
import { LOOT_VIEW as V } from './data/view.ts';
import { type Drop, G } from './game-state.ts';
import { gearLook, gearTitle } from './gear.ts';
import { SESSION } from './hud/state.ts';
import { lootBeamShown } from './prefs.ts';

interface Label {
  el: HTMLElement;
  id: number;
  x: number;
  y: number;
}

const layer = document.createElement('div');
layer.id = 'loot-names';
layer.className = 'hud';
document.body.insertBefore(layer, document.getElementById('hud'));
const pool: Label[] = [];
let shown = 0;

function label(i: number): Label {
  if (i === pool.length) {
    const el = document.createElement('span');
    layer.append(el);
    pool.push({ el, id: -1, x: Number.NaN, y: Number.NaN });
  }
  return pool[i];
}

function put(i: number, d: Drop, x: number, y: number): void {
  const l = label(i);
  if (l.id !== d.id) {
    l.id = d.id;
    l.el.textContent = gearTitle(d.gear);
    l.el.className = `ln ${gearLook(d.gear)}`;
  }
  if (l.el.hidden) l.el.hidden = false;
  if (l.x === x && l.y === y) return;
  l.x = x;
  l.y = y;
  l.el.style.transform = `translate(${x}px, ${y}px)`;
}

/** Per frame: labels while the names key (Alt) is held, hidden otherwise. */
export function lootLabelsUpdate(): void {
  let n = 0;
  if (SESSION.started && input.held('names')) {
    const drops = G.loot.drops;
    for (let k = 0; k < drops.length && n < V.max; k++) {
      const d = drops[k];
      if (!lootBeamShown(d.gear.q)) continue;
      const [sx, sy, sz] = toScreen(d.x, V.labelY, d.z);
      if (sz <= 1) put(n++, d, Math.round(sx), Math.round(sy));
    }
  }
  for (let i = n; i < shown; i++) pool[i].el.hidden = true;
  shown = n;
}
