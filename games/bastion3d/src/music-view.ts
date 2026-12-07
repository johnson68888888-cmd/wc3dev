// Soundtrack mood from the game state (view only, never written back): calm by day, dark while zombies are on the move,
// battle while the boss is up, silence after the end; birdsong by day, crickets and an owl at night.
import type { MusicMood } from '@wc3dev/sfx';
import { G } from './game-state.ts';
import { bossShown, SESSION } from './hud/state.ts';
import { Snd } from './sound.ts';
import { ZS } from './zombies.ts';

/** Per frame: hands the mood to the soundtrack (it ignores repeats and crossfades changes on its own clock). */
export function musicView(): void {
  const night = SESSION.started && (G.spawnQ.length > 0 || ZS.active > 0);
  Snd.setMood(mood(night), night ? 'night' : 'day');
}

function mood(night: boolean): MusicMood {
  if (G.over) return 'none';
  if (bossShown.value) return 'battle';
  return night ? 'dark' : 'calm';
}
