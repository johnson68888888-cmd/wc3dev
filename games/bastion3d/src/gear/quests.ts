// Quest gear in play (data/quests.ts): progress on the carried items, awakening when a condition is met. No DOM.
import { HERO } from '../data/hero.ts';
import { QUEST, type QuestKey } from '../data/quests.ts';
import { heroRefresh, heroUnit } from '../heroes/hero.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import type { Gear } from './gear.ts';

/** Each sealed carried item with quest k and its slot. */
function each(k: QuestKey, f: (g: Gear, slot: number) => void): void {
  const items = G.hero.items;
  for (let s = 0; s < HERO.slots; s++) {
    const g = items[s];
    if (typeof g === 'object' && g?.quest === k && !g.woke) f(g, s);
  }
}

function wake(g: Gear, slot: number): void {
  g.woke = true;
  heroRefresh();
  EV.emit(E.awakened, G.hero.x, 0, G.hero.z, 0, slot);
}

/** Night fell: the night counters restart; `unhurt` notes when the night began. */
export function questNight(): void {
  each('dawn', (g) => {
    g.qn = 0;
  });
  each('unhurt', (g) => {
    g.qn = G.time;
  });
}

/** Dawn broke: the hero alive and not hit since the night began awakens `unhurt`. */
export function questDawn(): void {
  const s = heroUnit();
  if (!s) return;
  each('unhurt', (g, slot) => {
    if (g.qn !== undefined && s.hitT < g.qn) wake(g, slot);
  });
}

/** Night quest credit for stuns, freezes and Bladestorm hits. */
export function questStun(n: number): void {
  if (!G.night || n <= 0) return;
  for (let slot = 0; slot < HERO.slots; slot++) {
    const g = G.hero.items[slot];
    if (typeof g !== 'object' || g?.quest !== 'dawn' || g.woke) continue;
    g.qn = (g.qn ?? 0) + n;
    if (g.qn >= QUEST.dawn.need) wake(g, slot);
  }
}

/** The hero killed a boss. */
export function questBoss(): void {
  const s = heroUnit();
  if (!s || s.hp >= s.def.hp * QUEST.brink.hp) return;
  each('brink', wake);
}
