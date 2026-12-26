// Recorded effects stay installed when the player switches dialogue languages.
import { type AckKind, Sfx, type SfxAtlas } from '@wc3dev/sfx';
import { PREFS } from '../app/prefs.ts';
import sfxAtlasUrl from '../assets/sfx/sfx-atlas.mp3?url';
import { SFX_ATLAS } from '../assets/sfx/sfx-atlas.ts';
import bodiesUrl from '../assets/sfx/sfx-bodies.mp3?url';
import { SFX_BODIES } from '../assets/sfx/sfx-bodies.ts';
import sfxCastsUrl from '../assets/sfx/sfx-casts.mp3?url';
import { SFX_CASTS } from '../assets/sfx/sfx-casts.ts';
import combatUrl from '../assets/sfx/sfx-combat.mp3?url';
import { SFX_COMBAT } from '../assets/sfx/sfx-combat.ts';
import landscapeUrl from '../assets/sfx/sfx-landscape.mp3?url';
import { SFX_LANDSCAPE } from '../assets/sfx/sfx-landscape.ts';
import signalsUrl from '../assets/sfx/sfx-signals.mp3?url';
import { SFX_SIGNALS } from '../assets/sfx/sfx-signals.ts';
import sfxVoicesEnUrl from '../assets/sfx/sfx-voices-en.mp3?url';
import { SFX_VOICES_EN } from '../assets/sfx/sfx-voices-en.ts';
import worksUrl from '../assets/sfx/sfx-works.mp3?url';
import { SFX_WORKS } from '../assets/sfx/sfx-works.ts';
import { VOLUMES, type VoiceLang } from '../data/settings.ts';
import { currentLang, type Lang } from '../i18n/t.ts';
import { scriptFile } from '../render/script-files.ts';

/** Effective unit voice language for a preference ('auto' follows the active interface language). */
export function resolvedVoiceLang(pref: VoiceLang = PREFS.voiceLang, ui: Lang = currentLang()): Lang {
  return pref === 'auto' ? ui : pref;
}

// A wordless character never falls through to speech from an older atlas, even while files decode.
export function replySample(key: string, kind: AckKind, lang: Lang = resolvedVoiceLang()): string {
  const en = `en:${key}:${kind}`;
  const zh = `ack:${key}:${kind}`;
  if (Object.hasOwn(SFX_VOICES_EN, en)) {
    if (lang === 'en') return en;
    if (Object.hasOwn(SFX_ATLAS, zh)) return zh;
  }
  return `unit-${key}-${kind}`;
}

const lab = import.meta.env.MODE === 'model-lab';
const game = !lab && import.meta.env.MODE !== 'buildings';
export const Snd = new Sfx({ ackKey: replySample, sampledAmbience: game || lab });

// Combat, movement and speech use the same tables on the review map. Only a match needs the town and landscape.
if (game) {
  Snd.setAtlas(sfxAtlasUrl, SFX_ATLAS);
  void Snd.addAtlas(landscapeUrl, SFX_LANDSCAPE);
  void Snd.addAtlas(signalsUrl, SFX_SIGNALS);
  void Snd.addAtlas(worksUrl, SFX_WORKS);
}
if (game || lab) {
  void keepAtlas(combatUrl, SFX_COMBAT);
  void keepAtlas(bodiesUrl, SFX_BODIES);
}
void keepAtlas(sfxCastsUrl, SFX_CASTS);
for (const v of VOLUMES) Snd.setVolume(v.bus, PREFS[v.pref]);

/** Map-specific banks stay loaded across language changes. */
export function keepAtlas(url: string, slices: SfxAtlas): Promise<boolean> {
  if (lab && import.meta.env.PROD && !url.startsWith('data:'))
    return scriptFile(url).then((data) => Snd.addAtlas(data, slices));
  return Snd.addAtlas(url, slices);
}

/** English keys have their own namespace, so a language change never tears down other banks. */
export function applyVoiceLang(pref: VoiceLang = PREFS.voiceLang): Promise<boolean> {
  Snd.cancelPendingVoice();
  if ((game || lab) && resolvedVoiceLang(pref) === 'en') return keepAtlas(sfxVoicesEnUrl, SFX_VOICES_EN);
  return Promise.resolve(Snd.atlasReady);
}
void applyVoiceLang();
