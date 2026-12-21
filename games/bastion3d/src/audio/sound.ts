// The game's sound effects (shared mixer from @wc3dev/sfx + 48 kHz stereo CC0 Foley atlas), at the player's volumes.
import { Sfx } from '@wc3dev/sfx';
import { PREFS } from '../app/prefs.ts';
import sfxAtlasUrl from '../assets/sfx/sfx-atlas.mp3?url';
import { SFX_ATLAS } from '../assets/sfx/sfx-atlas.ts';
import sfxVoicesEnUrl from '../assets/sfx/sfx-voices-en.mp3?url';
import { SFX_VOICES_EN } from '../assets/sfx/sfx-voices-en.ts';
import { VOLUMES } from '../data/settings.ts';
import { currentLang } from '../i18n/t.ts';

export const Snd = new Sfx();
Snd.setAtlas(sfxAtlasUrl, SFX_ATLAS);
if (currentLang() === 'en') Snd.addAtlas(sfxVoicesEnUrl, SFX_VOICES_EN);
for (const v of VOLUMES) Snd.setVolume(v.bus, PREFS[v.pref]);
