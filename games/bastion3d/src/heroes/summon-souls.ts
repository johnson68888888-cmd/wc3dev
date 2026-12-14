// 魂火: kills by the frost knight's Ghouls and Wyrm feed its soul stacks (data/summon-growth.ts), which strengthen
// both. A leaf module: the projectile and area code that land the killing blows import it.
import { SUMMON_GROWTH } from '../data/summon-growth.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';

const S = SUMMON_GROWTH.souls;

/** Soul stacks now (0..max). */
export const soulStacks = (): number => Math.min(S.max, Math.floor(G.hero.souls / S.per));

/** Hp / damage factor of the frost knight's summons from its soul stacks. */
export const soulMul = (): number => 1 + soulStacks() * S.step;

/** `n` kills by a Ghoul or the Wyrm: souls, and an event when a new stack is reached. */
export function soulGain(n: number): void {
  if (n <= 0 || G.hero.kind !== 'lichking') return;
  const was = soulStacks();
  G.hero.souls += n;
  const now = soulStacks();
  if (now > was) EV.emit(E.soulStack, G.hero.x, 0, G.hero.z, now);
}
