// Installs the recorded banks. Dialogue is English only, whatever the interface language is.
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
import { VOLUMES } from '../data/settings.ts';
import { scriptFile } from '../render/script-files.ts';

/** A character's spoken reply, or its body and equipment sound where no line is recorded. */
export function replySample(key: string, kind: AckKind): string {
  const line = `en:${key}:${kind}`;
  return Object.hasOwn(SFX_VOICES_EN, line) ? line : `unit-${key}-${kind}`;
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
  void keepAtlas(sfxVoicesEnUrl, SFX_VOICES_EN);
}
void keepAtlas(sfxCastsUrl, SFX_CASTS);
for (const v of VOLUMES) Snd.setVolume(v.bus, PREFS[v.pref]);

/** Adds a bank that stays installed. */
export function keepAtlas(url: string, slices: SfxAtlas): Promise<boolean> {
  if (lab && import.meta.env.PROD && !url.startsWith('data:'))
    return scriptFile(url).then((data) => Snd.addAtlas(data, slices));
  return Snd.addAtlas(url, slices);
}
