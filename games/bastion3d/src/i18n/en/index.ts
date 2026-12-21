// English for every player-facing Chinese source text (keys: core textKey) in en.json, ordered by the source file that
// first uses each key, plus the ids shown through tr().
import TEXT from './en.json' with { type: 'json' };
import { EN_IDS } from './ids.ts';

export const EN: Readonly<Record<string, string>> = { ...TEXT, ...EN_IDS };
