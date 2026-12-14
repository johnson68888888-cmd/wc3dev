// Refusal reasons as codes: `why('noRes')` / `why('needLv', 5)` in sim code ('' = allowed); `reasonText` for display.
import { REASON, type ReasonKey } from '../data/text.ts';

const SEP = ':';

/** A reason code; arguments follow the key, split by `:`. */
export function why(key: ReasonKey, ...args: (string | number)[]): string {
  return args.length ? [key, ...args].join(SEP) : key;
}

/** The key of a reason code. */
export const reasonKey = (code: string): string => code.split(SEP, 1)[0];

/** The player-facing text of a reason code ('' stays ''). */
export function reasonText(code: string): string {
  const [key, ...args] = code.split(SEP);
  const text: string | undefined = (REASON as Record<string, string>)[key];
  return text === undefined ? code : text.replace(/\{(\d)\}/g, (_m, i: string) => args[+i] ?? '');
}
