// The game's sound effects (shared mixer from @wc3dev/sfx + 48 kHz stereo CC0 Foley atlas), at the player's volumes.
import { Sfx } from '@wc3dev/sfx';
import { PREFS } from '../app/prefs.ts';
import sfxAtlasUrl from '../assets/sfx/sfx-atlas.mp3?url';
import { SFX_ATLAS } from '../assets/sfx/sfx-atlas.ts';
import { VOLUMES } from '../data/settings.ts';

export const Snd = new Sfx();
Snd.setAtlas(sfxAtlasUrl, SFX_ATLAS);
for (const v of VOLUMES) Snd.setVolume(v.bus, PREFS[v.pref]);
