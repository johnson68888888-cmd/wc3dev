// The game's sound effects (shared synth from @wc3dev/sfx), at the player's volumes.
import { Sfx } from '@wc3dev/sfx';
import { PREFS } from '../app/prefs.ts';
import { VOLUMES } from '../data/settings.ts';

export const Snd = new Sfx();
for (const v of VOLUMES) Snd.setVolume(v.bus, PREFS[v.pref]);
