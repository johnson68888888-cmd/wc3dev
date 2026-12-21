// What a lab actor can be asked to play: the motions, which of them are its own skills, and their button captions.
import { CALDERA, isSpell, type Spell } from '../data/caldera.ts';
import type { Exhibit } from '../data/model-lab.ts';
import { labCast } from '../data/thornwood-skills.ts';

export type Motion = 'Idle' | 'Walk' | 'Attack' | 'Spar' | 'Aura' | 'Cast' | 'Cast2' | Spell;
/** Which of the actor's `labCast` skills a motion plays, or -1. */
export const skillOf = (motion: Motion): number => (motion === 'Cast' ? 0 : motion === 'Cast2' ? 1 : -1);

/** A boss's own casts show only on that boss. */
export const fits = (key: Motion, model: string): boolean =>
  isSpell(key) || key === 'Aura' ? model === CALDERA : skillOf(key) < 0 || !!labCast(model, skillOf(key));
export function caption(a: Exhibit, [key, label]: readonly [Motion, string]): string {
  if (skillOf(key) >= 0) return ('model' in a && labCast(a.model, skillOf(key))?.name) || label;
  return key === 'Attack' && 'actor' in a && a.actor.shot === 'grace' ? '施法' : label;
}
