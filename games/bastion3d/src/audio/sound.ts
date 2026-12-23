// The game's sound effects (shared mixer from @wc3dev/sfx + 48 kHz stereo CC0 Foley atlas), at the player's volumes.
import { Sfx, type SfxAtlas } from '@wc3dev/sfx';
import { PREFS } from '../app/prefs.ts';
import sfxAtlasUrl from '../assets/sfx/sfx-atlas.mp3?url';
import { SFX_ATLAS } from '../assets/sfx/sfx-atlas.ts';
import sfxCastsUrl from '../assets/sfx/sfx-casts.mp3?url';
import { SFX_CASTS } from '../assets/sfx/sfx-casts.ts';
import sfxVoicesEnUrl from '../assets/sfx/sfx-voices-en.mp3?url';
import { SFX_VOICES_EN } from '../assets/sfx/sfx-voices-en.ts';
import { VOLUMES, type VoiceLang } from '../data/settings.ts';
import { currentLang, type Lang } from '../i18n/t.ts';

export const Snd = new Sfx();
// Review builds (`model-lab`, `buildings`) inline every asset into one HTML file; skip the MP3 atlases there so they
// stay within V8's string limit.
if (import.meta.env.MODE !== 'model-lab' && import.meta.env.MODE !== 'buildings') Snd.setAtlas(sfxAtlasUrl, SFX_ATLAS);
void Snd.addAtlas(sfxCastsUrl, SFX_CASTS);
for (const v of VOLUMES) Snd.setVolume(v.bus, PREFS[v.pref]);

/** Effective unit voice language for a preference ('auto' follows the active interface language). */
export function resolvedVoiceLang(pref: VoiceLang = PREFS.voiceLang, ui: Lang = currentLang()): Lang {
  return pref === 'auto' ? ui : pref;
}

/** Atlases a map brought along: a change of voices drops every overlay, so they are laid on again. */
const kept = new Map<string, SfxAtlas>();
export function keepAtlas(url: string, slices: SfxAtlas): Promise<boolean> {
  kept.set(url, slices);
  return Snd.addAtlas(url, slices);
}

/** Applies the chosen unit voice language live (overlays English voices or reverts to the shared Chinese base). */
export function applyVoiceLang(pref: VoiceLang = PREFS.voiceLang): Promise<boolean> {
  if (import.meta.env.MODE !== 'model-lab' && import.meta.env.MODE !== 'buildings' && resolvedVoiceLang(pref) === 'en')
    return Snd.addAtlas(sfxVoicesEnUrl, SFX_VOICES_EN);
  Snd.clearOverlays();
  for (const [url, slices] of kept) void Snd.addAtlas(url, slices);
  return Snd.addAtlas(sfxCastsUrl, SFX_CASTS);
}

void applyVoiceLang(PREFS.voiceLang);
