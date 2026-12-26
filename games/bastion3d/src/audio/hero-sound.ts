// The spinning blade, wind walk and flame patches last for the lifetime of their actual skills.
import { type BattleClip, MIX } from '../data/battle-sound.ts';
import { STORM_RITE } from '../data/hero-rites.ts';
import { FOLLOW, SWEEPS } from '../data/skill-sound.ts';
import { SKILL } from '../data/skills.ts';
import { SOUND_SPATIAL } from '../data/view.ts';
import { heroUnit } from '../heroes/hero.ts';
import { CAM } from '../render/camera.ts';
import { CLEAVE_KIND } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { inStasis, stasis } from '../sim/stasis.ts';
import { inSight } from '../world/vision.ts';
import { soundField } from './battle.ts';
import { Snd } from './sound.ts';
import { soundReach } from './sound-block.ts';
import { spotAt } from './spot.ts';

export function hearSweep(x: number, z: number, _r: number, kind: number): void {
  const [clip, mix] = SWEEPS[kind] ?? SWEEPS[CLEAVE_KIND.swing];
  soundField(x, z, clip, mix);
}

const running = { spin: 0, fire: false, hidden: false };
export function clearHeroSounds(): void {
  running.spin = 0;
  running.fire = running.hidden = false;
  Snd.stopSustains();
}

function follow(clip: BattleClip, x: number, z: number, age: number, level: number, side = 0): void {
  const { tx, tz, yaw } = CAM;
  if ((x - tx) ** 2 + (z - tz) ** 2 >= SOUND_SPATIAL.range ** 2 || !inSight(x, z)) {
    Snd.sustain(clip, null);
    return;
  }
  const spot = spotAt(x, z, tx, tz, yaw, SOUND_SPATIAL.range * soundReach(x, z, tx, tz));
  spot.pan = Math.max(-1, Math.min(1, spot.pan + side));
  spot.gain *= level;
  Snd.sustain(clip, spot, age);
}

function rain(): void {
  // If cooldown reductions overlap fields, listen to the nearest visible one.
  let best: (typeof G.hero.zones)[number] | undefined;
  let dist = SOUND_SPATIAL.range ** 2;
  for (const patch of G.hero.zones) {
    const d = (patch.x - CAM.tx) ** 2 + (patch.z - CAM.tz) ** 2;
    if (d < dist && inSight(patch.x, patch.z)) {
      dist = d;
      best = patch;
    }
  }
  if (best) follow('cast-fire-trail', best.x, best.z, SKILL.flare.dur - best.left, FOLLOW.fire);
  else if (running.fire) Snd.sustain('cast-fire-trail', null);
  running.fire = !!best;
}

/** No timers: a pause or time stop silences the loop, and resuming uses the remaining game time. */
export function hearHeroSkills(playing: boolean): void {
  const active = running.spin > 0 || running.fire || running.hidden;
  if (!playing || !Snd.on) {
    if (active) clearHeroSounds();
    return;
  }
  const { st, zones } = G.hero;
  if (!active && !zones.length && st.bladestorm <= 0 && st.windwalk <= 0) return;
  if (zones.length || running.fire) rain();
  followBlade();
}

function followBlade(): void {
  const { st, stFull } = G.hero;
  const s = heroUnit();
  const free = s && !inStasis(stasis(), s);
  if (free && st.bladestorm > 0) {
    const angle = G.time * STORM_RITE.radiansPerSecond - CAM.yaw;
    const level = FOLLOW.air + FOLLOW.pulse * Math.cos(angle);
    follow('cast-cyclone', s.x, s.z, stFull.bladestorm - st.bladestorm, level, FOLLOW.width * Math.sin(angle));
  } else if (running.spin > 0) {
    Snd.sustain('cast-cyclone', null);
    if (free && st.bladestorm <= 0 && running.spin < FOLLOW.settle) soundField(s.x, s.z, 'cast-wind-down', MIX.heavy);
  }
  running.spin = free ? st.bladestorm : 0;
  if (free && st.windwalk > 0) follow('cast-slipstream', s.x, s.z, stFull.windwalk - st.windwalk, FOLLOW.stride);
  else if (running.hidden) Snd.sustain('cast-slipstream', null);
  running.hidden = !!free && st.windwalk > 0;
}
