// Which clip a helper shows, read from the simulation. Pure: the view only keeps the clocks.
import { horde } from '../ai/horde-state.ts';
import { BLD, type Building } from '../buildings/buildings.ts';
import { DUTY } from '../data/duty.ts';
import { type Helper, INDUSTRY } from '../data/horde-industry.ts';
import { guardOffset, ZT } from '../data/zombies.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';

export interface Showing {
  clip: string;
  /** Clip time as a share of its length, or null to run on the view's clock. */
  phase: number | null;
  /** The building the body turns to. */
  face?: Building;
}
/** What the view remembers of one helper between frames. */
export interface Memory {
  job: Helper;
  loaded: boolean;
  /** Cycles walked. */
  gait: number;
  /** Seconds stood, and seconds since the load was taken up or set down. */
  stood: number;
  shifted: number;
}

/** The unfinished building smith `i` works on: the industry names it once a smith stands close enough. */
function bench(i: number): Building | undefined {
  const b = BLD[horde()?.industry.builder ?? -1];
  if (!b?.alive || b.done) return;
  return Math.hypot(b.x - Z.x[i], b.z - Z.z[i]) <= b.def.w / 2 + 2 ? b : undefined;
}
/** The clip that takes up or sets down the load, while helper `m` stands still for it. */
export function shifting(m: Memory, clips: ReadonlyMap<string, number>): { clip: string; at: number } | undefined {
  const { loaded } = DUTY[m.job];
  const s = m.loaded ? loaded?.up : loaded?.down;
  return s && m.stood >= m.shifted && m.shifted < (clips.get(s.clip) ?? 0) ? s : undefined;
}
/** The struck building warden `i` was called back to. */
function called(i: number): boolean {
  return BLD.some(
    (b) =>
      b?.alive &&
      b.f === Z.f[i] &&
      G.time - b.hitT < INDUSTRY.rally &&
      Math.hypot(b.x - Z.x[i], b.z - Z.z[i]) < b.def.w / 2 + 4,
  );
}
function standing(i: number, m: Memory, clips: ReadonlyMap<string, number>): Showing {
  const look = DUTY[m.job];
  const site = m.job === 'H01' ? bench(i) : undefined;
  if (site) return { clip: 'Work', phase: null, face: site };
  const shift = shifting(m, clips);
  if (shift) return { clip: shift.clip, phase: m.shifted / (clips.get(shift.clip) ?? 1) };
  const g = look.gesture;
  const since = g ? (m.stood - g.first) % g.every : -1;
  if (g && since >= 0) {
    const clip = m.job === 'H04' && called(i) ? 'Recall' : g.clip;
    const long = clips.get(clip) ?? 0;
    if (since < long) return { clip, phase: since / long };
  }
  return { clip: m.loaded && look.loaded ? look.loaded.idle : 'Idle', phase: null };
}
function moving(m: Memory, speed: number): { clip: string; stride: number } {
  const look = DUTY[m.job];
  if (m.loaded && look.loaded) return look.loaded.walk;
  return look.run && speed > look.run.above ? look.run : look.walk;
}
/** `went` metres since the last picture, `speed` m/s, `mt` the shown age of the simulation's mode. */
export function stance(
  i: number,
  m: Memory,
  clips: ReadonlyMap<string, number>,
  { went, speed, mt }: { went: number; speed: number; mt: number },
): Showing {
  if (Z.state[i] === ZSTATE.dying) return { clip: 'Death', phase: Math.min(1, mt / (clips.get('Death') ?? 1)) };
  if (Z.mode[i] !== ANIM.idle) m.stood = 0;
  if (Z.mode[i] === ANIM.attack)
    return { clip: 'Attack', phase: (mt / ZT[Z.type[i]].rate + guardOffset(Z.rank[i], Z.vr[i])) % 1 };
  if (Z.mode[i] === ANIM.idle) return standing(i, m, clips);
  const gait = moving(m, speed);
  m.gait = (m.gait + went / gait.stride) % 1;
  return { clip: gait.clip, phase: m.gait };
}
