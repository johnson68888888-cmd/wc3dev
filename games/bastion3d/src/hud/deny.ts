// Feedback for a refused command: the message line, a deny sound throttled per reason key, and a flash on the gold /
// wood counters when the money is short.

import { hintFire } from '../app/hints.ts';
import { Snd } from '../audio/sound.ts';
import { HUD } from '../data/view.ts';
import { reasonKey, reasonText } from '../sim/reason.ts';
import { msg } from './state.ts';

/** Bumped to replay a counter's flash (top-bar.tsx keys the counter on it; hudSignature folds it in). */
export const resFlash = { gold: 0, wood: 0 };

const SHORT_GOLD = new Set(['noGold']);
const SHORT_BOTH = new Set(['noRes', 'repairShort']);
const lastAt = new Map<string, number>();

/** True (and remembered) when reason `key` was not announced within HUD.errSoundMs before `now`. */
export function denyDue(key: string, now: number): boolean {
  const t = lastAt.get(key);
  if (t !== undefined && now - t < HUD.errSoundMs) return false;
  lastAt.set(key, now);
  return true;
}

/** Shows a refusal (reason code) with its sound and, for a money shortage, the flash. */
export function refuse(code: string): void {
  msg(reasonText(code));
  const key = reasonKey(code);
  if (key === 'popCap') hintFire('popFull');
  if (denyDue(key, performance.now())) Snd.deny();
  const gold = SHORT_GOLD.has(key) || SHORT_BOTH.has(key);
  const wood = SHORT_BOTH.has(key);
  resFlash.gold += +gold;
  resFlash.wood += +wood;
}
