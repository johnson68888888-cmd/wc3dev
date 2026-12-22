// The sunken court: what every skill of its six fighters does (who they are: court-wild.ts). Times come from the baked
// clips (tide-clips.json).
import { t } from '../i18n/t.ts';
import { COURT_STATS, type CourtId } from './court-wild.ts';
import { unitDef } from './def-shape.ts';
import { COURT_HEFT } from './heft.ts';
import CLIPS from './tide-clips.json' with { type: 'json' };
import { UDEF, type UnitDef, type UnitKey } from './units.ts';

export type { CourtId };
export const COURT_IDS: readonly CourtId[] = ['QE', 'T1', 'PB', 'HB', 'C2', 'JA'];
export interface Clip {
  seconds: number;
  hits?: number[];
  stride?: number;
  tip?: number[][];
}
export const courtClip = (id: string, name: string): Clip => {
  const c = (CLIPS as Record<string, Record<string, Clip>>)[id]?.[name];
  if (!c) throw Error(`No clip ${name} of ${id}`);
  return c;
};
/** Moment `k` at which clip `name` of `id` lands. */
export const beat = (id: string, name: string, k = 0): number => courtClip(id, name).hits?.[k] ?? 0;

/** A move of a fighter: the clip it plays, how it may start and until when it keeps turning to its mark. */
export interface Deed {
  clip: string;
  name: string;
  cd: number;
  /** Farthest target (m, centre to centre), and nearest. */
  range: number;
  near?: number;
  /** Enemies wanted round the mark before the court spends it. */
  crowd?: number;
  /** Second of the clip from which the aim is fixed. */
  lock: number;
  note: string;
}
interface CourtUnit {
  /** The army's kind it walks and aims like. */
  like: UnitKey;
  taunt?: number;
  /** Ranged fighters give ground to anybody nearer than this. */
  keep?: number;
  weapon?: string;
  /** What the soft light of its body and its water look like: tail fin drags etc. stay in the view. */
  blow: Deed;
  skills: Readonly<Record<string, Deed>>;
}
const strike = (name: string, range: number, lock: number, note: string): Deed => ({
  clip: 'Attack',
  name,
  cd: 0,
  range,
  lock,
  note,
});

export const COURT: Readonly<Record<CourtId, CourtUnit>> = {
  QE: {
    like: 'ranger',
    weapon: 'E7',
    blow: strike(t`穿潮`, 15, 0.95, t`水矛自中央戟尖射出，命中爆水`),
    skills: {
      eddy: { clip: 'Eddy', name: t`逆潮涡牢`, cd: 11, range: 14, crowd: 3, lock: 0.6, note: t`三次牵引，第四次合拢` },
      walls: {
        clip: 'Walls',
        name: t`断海双壁`,
        cd: 13,
        range: 13,
        crowd: 3,
        lock: 0.7,
        note: t`两侧浪墙夹击，前后两端安全`,
      },
      veil: { clip: 'Veil', name: t`深海御幕`, cd: 18, range: 15, lock: 0, note: t`水幕吸收伤害，破裂后落回地面` },
      depths: {
        clip: 'Ultimate',
        name: t`万渊葬潮`,
        cd: 34,
        range: 24,
        crowd: 4,
        lock: 2,
        note: t`巨鲲吞冲，再以尾鳍拍落`,
      },
    },
  },
  T1: {
    like: 'guardsman',
    taunt: 6,
    weapon: 'W1',
    blow: strike(t`沉锤斜砸`, 2.8, 0.92, t`主目标重伤，旁边的敌人受余力`),
    skills: {
      slam: {
        clip: 'Slam',
        name: t`沉舰重压`,
        cd: 8,
        range: 4.2,
        crowd: 2,
        lock: 1.3,
        note: t`锤心重击，扇形水压掀起敌人`,
      },
    },
  },
  PB: {
    like: 'ranger',
    keep: 4,
    weapon: 'W3',
    blow: strike(t`珠潮`, 12, 0.82, t`水珠命中才结算`),
    skills: {
      mend: { clip: 'Heal', name: t`回生潮`, cd: 6, range: 12, lock: 1, note: t`先治最重的伤员，再跳向其他伤员` },
    },
  },
  HB: {
    like: 'ranger',
    keep: 5,
    weapon: 'W4',
    blow: strike(t`飞矛`, 14, 0.86, t`长矛离手，命中第一个敌人`),
    skills: {
      pierce: { clip: 'Pierce', name: t`裂浪贯穿`, cd: 8, range: 16, crowd: 2, lock: 1.3, note: t`沿直线逐个穿透` },
    },
  },
  C2: {
    like: 'guardsman',
    blow: strike(t`左右巨钳`, 2.1, 0.76, t`两钳交替，内齿闭合时命中`),
    skills: { shear: { clip: 'Shear', name: t`断甲钳杀`, cd: 7, range: 6, lock: 0.95, note: t`双钳短冲，合拢时破甲` } },
  },
  JA: {
    like: 'ranger',
    keep: 3,
    blow: strike(t`触须电弧`, 10, 0.95, t`水电弧跳向近旁的敌人`),
    skills: {
      mines: {
        clip: 'Mines',
        name: t`连锁水雷`,
        cd: 9,
        range: 12,
        crowd: 2,
        lock: 0.5,
        note: t`五枚水雷，首爆后依距离传导`,
      },
    },
  },
};

const DEFS = new Map<CourtId, UnitDef>();
/** The army def a court fighter walks with. */
export function courtDef(id: CourtId): UnitDef {
  let d = DEFS.get(id);
  if (!d) {
    const { like, taunt } = COURT[id];
    const { sc: _height, body, name, ...stats } = COURT_STATS[id];
    const melee = UDEF[like].melee;
    d = unitDef({
      ...UDEF[like],
      crit: 0,
      evade: 0,
      flee: 0,
      sight: 20,
      sc: 1,
      ...stats,
      ...(taunt ? { taunt } : {}),
      name,
      melee,
      guest: { id, heft: COURT_HEFT[id], body },
    });
    DEFS.set(id, d);
  }
  return d;
}

/** Skill numbers. Lengths in metres, speeds in m/s, damage before armour. */
export const TIDE = {
  /** Three hits fill a mark; the next one empties it into one backflow, which marks nobody. */
  crown: { full: 3, lasts: 9, r: 3, dmg: 80, pull: 1.2 },
  lance: { speed: 34, r: 0.7, splash: 1.7, part: 0.45 },
  eddy: { r: 6.5, pull: 11, time: 0.28, dmg: 26, shut: 150, stun: 1, core: 1.1, slow: 0.55 },
  walls: { length: 15, half: 5.5, from: 1.3, dmg: 190, push: 1.5, stun: 0.7 },
  veil: { hp: 1400, lasts: 9, r: 4.2, push: 1.6, dmg: 60 },
  /** The lane begins at the trench, `ahead` of her. */
  depths: {
    ahead: 7,
    from: 1,
    to: 24,
    half: 4.2,
    pull: 5.2,
    gulp: 430,
    slap: 260,
    slapAt: 5.2,
    slapR: 5,
    stun: 1.2,
    push: 3,
  },
  hammer: { cone: 0.8, side: 0.4, push: 0.9 },
  slam: { ahead: 3.1, core: 1.9, dmg: 170, fan: 0.62, length: 7.5, speed: 16, wave: 75, push: 2.2, stun: 0.6 },
  /** Standing this long roots the guard; the first step lets go. */
  ballast: { after: 0.6 },
  pearl: { speed: 15, r: 0.55, splash: 1.3, part: 0.4 },
  mend: { heal: [120, 95, 75, 60, 45], leap: 8, hop: 0.24 },
  spear: { speed: 30, r: 0.6 },
  pierce: { speed: 42, r: 0.8, dmg: 125, length: 19, fade: 0.9, push: 0.8 },
  shear: { dash: 4.2, reach: 2.4, dmg: 120, sunder: 6, lasts: 6 },
  arc: { leap: 4.2, jumps: 3, hop: 0.09, fade: 0.75 },
  mines: {
    count: 5,
    spread: 3.1,
    fly: 0.55,
    fuse: 1.15,
    r: 2.3,
    dmg: 62,
    link: 5,
    hop: 0.16,
    after: 0.32,
    wake: 18,
    stun: 0.35,
  },
} as const;

/** The leviathan on its way: `w` seconds after the trident named the lane. Its middle along the lane and up (m), and
 *  how far its nose points up (radians). One path for the picture and for what it swallows. */
const PATH = [
  // w, along, up, pitch
  [0, -3.5, -13, 1.15],
  [0.4, -2.2, -4.5, 1.05],
  [0.9, 0.2, 1.8, 0.72],
  [1.35, 1.2, 2.5, 0.6],
  [1.72, 0.6, 3, 0.66],
  [2, 12.2, 0.4, -0.12],
  [2.3, 14, 0, -0.1],
  [2.9, 14.6, 0.1, -0.04],
  [3.2, 15.4, -0.4, -0.2],
  [3.9, 18.5, -7, -0.5],
  [4.6, 22, -15, -0.7],
] as const;
export const WHALE = {
  nose: 8.4,
  seconds: 4.6,
  bite: beat('V2', 'Hunt', 0),
  slap: beat('V2', 'Hunt', 1),
  lunge: 1.72,
} as const;
export function whaleAt(w: number, out: { along: number; up: number; pitch: number }): void {
  let i = 0;
  while (i < PATH.length - 2 && PATH[i + 1][0] <= w) i++;
  const [a, b] = [PATH[i], PATH[i + 1]];
  const u = Math.min(1, Math.max(0, (w - a[0]) / (b[0] - a[0])));
  // the leap gathers speed, everything else eases
  const k = a[0] === WHALE.lunge ? u * u * (1.6 - 0.6 * u) : u * u * (3 - 2 * u);
  out.along = a[1] + (b[1] - a[1]) * k;
  out.up = a[2] + (b[2] - a[2]) * k;
  out.pitch = a[3] + (b[3] - a[3]) * k;
}
