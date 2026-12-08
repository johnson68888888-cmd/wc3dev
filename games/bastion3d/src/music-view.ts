// Soundtrack mood from the game state (view only, never written back): calm by day, dark at night (G.night),
// tense while zombies press the base (music-mood.ts), battle while the boss is up, silence after the end;
// birdsong by day, crickets and an owl at night.
import type { MusicMood } from '@wc3dev/sfx';
import { BLD } from './buildings.ts';
import { MOOD } from './data/music.ts';
import { G } from './game-state.ts';
import { heroUnit } from './hero.ts';
import { bossShown, SESSION } from './hud/state.ts';
import { freshMoodState, type MoodInput, moodStep } from './music-mood.ts';
import { Snd } from './sound.ts';
import { MAXZ, Z, ZSTATE, zEach } from './zombies.ts';

const state = freshMoodState();
const input: MoodInput = { over: false, boss: false, night: false, near: 0, waveOn: false, heroHp: 1 };
let mood: MusicMood = 'none';
let tick = -1;
/** zombie rows already counted this sample (a zombie between two buildings counts once) */
const seen = new Int32Array(MAXZ);
let epoch = 0;
let nearCount = 0;

function count(i: number): void {
  if (Z.state[i] !== ZSTATE.active || seen[i] === epoch) return;
  seen[i] = epoch;
  nearCount++;
}

/** Per frame: hands the mood to the soundtrack (it ignores repeats and crossfades changes on its own clock). */
export function musicView(): void {
  const night = SESSION.started && G.night;
  const t = Math.floor(G.time * MOOD.rate);
  if (t !== tick) {
    tick = t;
    sample(night);
    mood = moodStep(state, input, G.time);
  }
  Snd.setMood(mood, night ? 'night' : 'day');
}

function sample(night: boolean): void {
  input.over = G.over;
  input.boss = bossShown.value;
  input.night = night;
  input.waveOn = G.spawnQ.length > 0;
  epoch++;
  nearCount = 0;
  for (let i = 0; i < Z.n; i++) if (Z.wave[i] > 0 && Z.state[i] !== ZSTATE.dying) input.waveOn = true;
  for (const b of BLD) {
    if (!b.alive || !b.done || b.def.wall) continue;
    zEach(b.x, b.z, MOOD.radius, count);
  }
  input.near = nearCount;
  const h = heroUnit();
  input.heroHp = h ? h.hp / h.def.hp : 1;
}
