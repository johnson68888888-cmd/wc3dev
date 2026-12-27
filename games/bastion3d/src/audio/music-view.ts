// Soundtrack mood from the game state (view only, never written back): calm by day, dark at night (G.night),
// tense while zombies press the base (music-mood.ts), battle while the boss is up, silence after the end;
// birdsong by day, crickets and an owl at night.

import type { MusicMood } from '@wc3dev/sfx';
import { BLD } from '../buildings/buildings.ts';
import { MOOD } from '../data/music.ts';
import { SOUNDSCAPE } from '../data/soundscape.ts';
import { heroUnit } from '../heroes/hero.ts';
import { fiendBars } from '../hud/calamity-watch.ts';
import { bossShown, SESSION } from '../hud/state.ts';
import { CAM } from '../render/camera.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { HALF, N } from '../world/grid.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { hearReport } from './battle.ts';
import { hearHeroSkills } from './hero-sound.ts';
import { hearCrowd, landscape } from './landscape.ts';
import { freshMoodState, type MoodInput, moodStep, NEAR_CELL, type NearResult, nearBase } from './music-mood.ts';
import { Snd } from './sound.ts';

const state = freshMoodState();
const input: MoodInput = { over: false, boss: false, night: false, near: 0, waveOn: false, heroHp: 1 };
let mood: MusicMood = 'none';
let tick = -1;
let audible = false;
let playing = false;
let listenerX = 0;
let listenerZ = 0;
let sampledAt = 0;
let grid = new Uint8Array(0);
const res: NearResult = { near: 0, waveOn: false };
let bx = new Float32Array(64);
let bz = new Float32Array(64);

/** Per frame: hands the mood to the soundtrack (it ignores repeats and crossfades changes on its own clock). */
export function musicView(): void {
  const night = SESSION.started && G.night;
  const t = Math.floor(G.time * MOOD.rate);
  const active = SESSION.started && !G.over;
  hearReport(active);
  hearHeroSkills(active && SESSION.speed > 0);
  const moved = CAM.tx !== listenerX || CAM.tz !== listenerZ;
  const pan = active && Snd.on && moved && performance.now() - sampledAt >= SOUNDSCAPE.pausedRefresh;
  if (pan || t !== tick || audible !== Snd.on || playing !== active || night !== input.night || G.over !== input.over) {
    listenerX = CAM.tx;
    listenerZ = CAM.tz;
    sampledAt = performance.now();
    playing = active;
    audible = Snd.on;
    tick = t;
    sample(night);
    mood = moodStep(state, input, G.time);
    landscape(playing, night);
  }
  Snd.setMood(import.meta.env.MODE === 'model-lab' ? 'none' : mood, 'none');
}

function sample(night: boolean): void {
  input.over = G.over;
  input.boss = bossShown.value || fiendBars().some((b) => b.at);
  input.night = night;
  input.waveOn = G.spawnQ.length > 0;
  const cols = N / NEAR_CELL;
  if (grid.length !== cols * cols) grid = new Uint8Array(cols * cols);
  if (bx.length < BLD.length) {
    bx = new Float32Array(BLD.length * 2);
    bz = new Float32Array(BLD.length * 2);
  }
  let nb = 0;
  for (const b of BLD) {
    if (!b.alive || !b.done || b.def.wall || !isAlly(HUMAN, b.f)) continue;
    bx[nb] = b.x;
    bz[nb++] = b.z;
  }
  const hear = playing && audible ? hearCrowd : undefined;
  nearBase(
    grid,
    cols,
    HALF,
    MOOD.radius,
    bx,
    bz,
    nb,
    Z.x,
    Z.z,
    Z.state,
    Z.wave,
    Z.n,
    ZSTATE.active,
    ZSTATE.dying,
    res,
    hear,
  );
  input.near = res.near;
  input.waveOn ||= res.waveOn;
  const h = heroUnit();
  input.heroHp = h ? h.hp / h.def.hp : 1;
}
