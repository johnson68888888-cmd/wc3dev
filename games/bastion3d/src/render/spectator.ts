// Camera cuts use real seconds. Only presentation events and publicly visible targets enter the shot list.
import { signal } from '@preact/signals';
import { DIRS4 } from '@wc3dev/rts/sim';
import { playerDeputy } from '../ai/control-state.ts';
import { CAMPS } from '../data/camps.ts';
import { HERO_AI } from '../data/hero-ai.ts';
import { WATCH } from '../data/settings.ts';
import { heroUnit } from '../heroes/hero.ts';
import { G } from '../sim/game-state.ts';
import { CAMP } from '../world/grid.ts';
import { followEnd } from './camera-follow.ts';

export const spectating = signal(false);
let left = 0;
const next = { x: 0, z: 0, priority: 0 };

export function watchToggle(): void {
  followEnd();
  spectating.value = !spectating.value;
  left = next.priority = 0;
}

export function watchAt(kind: keyof typeof WATCH.priority, x: number, z: number): void {
  if (!spectating.peek() || WATCH.priority[kind] < next.priority) return;
  next.priority = WATCH.priority[kind];
  next.x = x;
  next.z = z;
}

export function watchWave(mask: number): void {
  for (let i = 0; i < DIRS4.length; i++) {
    if (!(mask & (1 << i))) continue;
    const dir = DIRS4[i];
    watchAt('wave', CAMP.x + dir[0] * HERO_AI.post, CAMP.z + dir[1] * HERO_AI.post);
    return;
  }
}

function liveTargets(): void {
  const h = heroUnit();
  if (h && h.tid !== -1) {
    for (let i = 0; i < G.camps.length; i++) {
      const c = G.camps[i];
      if (c.left && (h.x - c.x) ** 2 + (h.z - c.z) ** 2 <= CAMPS.alert.r ** 2) watchAt('camp', c.x, c.z);
    }
  }
  const a = playerDeputy().army;
  if (!a) return;
  const front = a.sides[a.front];
  if (front.pressure) watchAt('wave', front.x, front.z);
}

export function watchFrame(cam: { tx: number; tz: number }, dt: number, manual: boolean): void {
  if (!spectating.peek()) return;
  if (manual) {
    spectating.value = false;
    return;
  }
  left -= dt;
  if (left > 0) return;
  liveTargets();
  const h = heroUnit();
  cam.tx = next.priority ? next.x : (h?.x ?? CAMP.x);
  cam.tz = next.priority ? next.z : (h?.z ?? CAMP.z);
  next.priority = 0;
  left = WATCH.shot;
}
