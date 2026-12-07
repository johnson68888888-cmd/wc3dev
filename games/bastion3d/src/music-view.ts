// Soundtrack mood from the game state (view only, never written back): calm by day, dark at night (G.night),
// battle while the boss is up, silence after the end; birdsong by day, crickets and an owl at night.
import type { MusicMood } from '@wc3dev/sfx';
import { G } from './game-state.ts';
import { bossShown, SESSION } from './hud/state.ts';
import { Snd } from './sound.ts';

/** Per frame: hands the mood to the soundtrack (it ignores repeats and crossfades changes on its own clock). */
export function musicView(): void {
  const night = SESSION.started && G.night;
  Snd.setMood(mood(night), night ? 'night' : 'day');
}

function mood(night: boolean): MusicMood {
  if (G.over) return 'none';
  if (bossShown.value) return 'battle';
  return night ? 'dark' : 'calm';
}
