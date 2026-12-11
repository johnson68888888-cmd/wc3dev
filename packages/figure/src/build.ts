// Figure builds: per-character proportions (bone length / girth, chest, hunch, head, hands, feet, pauldrons, weapon)
// mapped from the standard rig, the posing pivots that go with them, and the rest-space map for gear anchors.
import type { Vec3 } from '@wc3dev/procgeo';
import { CAPE_PIV, FIG_PIV, JOINT, PART } from './rig.ts';

/** Length (along the bone) and girth (across it) scales of a limb pair. */
export interface BoneScale {
  len?: number;
  girth?: number;
}

/**
 * A character's proportions relative to the standard figure (every field 1 / 0 = unchanged). Limb lengths move the
 * joints (feet stay on the ground); end scales grow a part about a fixed point, so grips and soles stay put.
 */
export interface FigureBuild {
  /** waist to neck length, chest breadth (x, also moves the shoulders) and depth (z), forward pitch (rad) */
  torso?: { len?: number; breadth?: number; depth?: number; hunch?: number };
  /** head scale about the neck; `lift` pitches it back up against the hunch (rad) */
  head?: number;
  lift?: number;
  arms?: BoneScale;
  legs?: BoneScale;
  /** hands about the grip point, feet about the sole, pauldrons / shoulder caps about the shoulder, weapon about
   *  the grip */
  hands?: number;
  feet?: number;
  pauldrons?: number;
  weapon?: number;
}

/** A built figure's rig: the 12 posing pivots (FIG_PIV order + cape hinge) and the rest-space map of each part. */
export interface FigureRig {
  readonly build: FigureBuild;
  readonly piv: readonly Vec3[];
  /** Maps a standard-rig rest point on `part` to this build's rest pose. */
  map(part: number, p: Vec3): Vec3;
}

/** One part's bone on the standard rig: pivot index (FIG_PIV, 11 = cape), direction and length to its end. */
interface Bone {
  piv: Vec3;
  dir: Vec3;
  len: number;
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scl = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const rotX = (v: Vec3, a: number): Vec3 => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [v[0], c * v[1] - s * v[2], s * v[1] + c * v[2]];
};
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function bone(piv: Vec3, end: Vec3): Bone {
  const d = sub(end, piv);
  const len = Math.hypot(...d);
  return { piv, dir: scl(d, 1 / len), len };
}

/** Standard bone per part (cape and weapon: a short dummy bone, they only scale uniformly; shoulder plates: the
 *  upper arm's). */
export const BONES: readonly Bone[] = [
  bone(FIG_PIV[0], FIG_PIV[1]),
  bone(FIG_PIV[1], [0, 1.8, 0.02]),
  bone(FIG_PIV[2], JOINT.el(1)),
  bone(FIG_PIV[3], JOINT.el(-1)),
  bone(FIG_PIV[4], JOINT.kn(1)),
  bone(FIG_PIV[5], JOINT.kn(-1)),
  bone(FIG_PIV[10], [FIG_PIV[10][0], FIG_PIV[10][1] - 1, FIG_PIV[10][2]]),
  bone(FIG_PIV[6], JOINT.wr(1)),
  bone(FIG_PIV[7], JOINT.wr(-1)),
  bone(FIG_PIV[8], JOINT.an(1)),
  bone(FIG_PIV[9], JOINT.an(-1)),
  bone(CAPE_PIV, [CAPE_PIV[0], CAPE_PIV[1] - 1, CAPE_PIV[2]]),
  bone(FIG_PIV[2], JOINT.el(1)),
  bone(FIG_PIV[3], JOINT.el(-1)),
];

const isArm = (p: number): boolean => p === PART.armL || p === PART.armR;
const isFore = (p: number): boolean => p === PART.forearmL || p === PART.forearmR;
const isLeg = (p: number): boolean => p === PART.legL || p === PART.legR;
const isShin = (p: number): boolean => p === PART.shinL || p === PART.shinR;

/** Grows `l` (local to the pivot) about local point `c` by k, weighted by w. */
const grow = (l: Vec3, c: Vec3, k: number, w: number): Vec3 => add(c, scl(sub(l, c), 1 + (k - 1) * w));

/** End-part scales in the part's local frame: hands, feet, pauldrons, head and weapon. */
function endScale(B: FigureBuild, part: number, l: Vec3): Vec3 {
  const b = BONES[part];
  const s = dot(l, b.dir);
  if (isFore(part) && B.hands)
    return grow(l, sub(JOINT.hand(Math.sign(b.piv[0])), b.piv), B.hands, smooth(0.85 * b.len, 1.1 * b.len, s));
  if (isShin(part) && B.feet) {
    const sole: Vec3 = [0, -b.piv[1], 0.035];
    return grow(l, sole, B.feet, smooth(0.85 * b.len, 1.05 * b.len, s));
  }
  if (isArm(part) && B.pauldrons) return grow(l, [0, 0.01, 0], B.pauldrons, 1 - smooth(0.03, 0.15, s));
  if (part === PART.head && B.head) return scl(l, B.head);
  if (part === PART.weapon && B.weapon) return scl(l, B.weapon);
  return l;
}

/** Length and girth scales of a part's bone: [len, girth x, girth z]. */
function boneScale(B: FigureBuild, part: number): Vec3 {
  const T = B.torso ?? {};
  if (part === PART.torso || part === PART.cape) return [T.len ?? 1, T.breadth ?? 1, T.depth ?? 1];
  const limb = isArm(part) || isFore(part) ? B.arms : isLeg(part) || isShin(part) ? B.legs : undefined;
  const g = limb?.girth ?? 1;
  return [limb?.len ?? 1, g, g];
}

/** Stretches `l` along the part's bone between its pivot and its end (beyond: moved, not stretched), girth across. */
function boneStretch(part: number, l: Vec3, [len, gx, gz]: Vec3): Vec3 {
  const b = BONES[part];
  const a = dot(l, b.dir);
  const across = sub(l, scl(b.dir, a));
  const a2 = a < 0 ? a : a < b.len ? a * len : a + b.len * (len - 1);
  return add(scl(b.dir, a2), [across[0] * gx, across[1] * (gx + gz) * 0.5, across[2] * gz]);
}

/** FIG_PIV index of each part's pivot (11: the cape hinge; shoulder plates: the shoulders). */
const PIV_OF = [0, 1, 2, 3, 4, 5, 10, 6, 7, 8, 9, 11, 2, 3] as const;
/** Standard pivots plus the cape hinge, indexed like PIV_OF. */
const STD_PIV: readonly Vec3[] = [...FIG_PIV, CAPE_PIV];

/** Rest pitch of a part: the hunch carries the upper body; the head lifts back against it. */
function restPitch(B: FigureBuild, part: number): number {
  const h = B.torso?.hunch ?? 0;
  if (isLeg(part) || isShin(part)) return 0;
  return part === PART.head ? h - (B.lift ?? 0) : h;
}

/** The rig of `build`: new pivots top-down (each child's from its parent's map), then a map per part. */
export function figureRig(build: FigureBuild = {}): FigureRig {
  const rise = ((build.legs?.len ?? 1) - 1) * (FIG_PIV[4][1] - JOINT.an(1)[1]);
  const piv: Vec3[] = STD_PIV.map((p) => [...p] as Vec3);
  const place = (part: number, p: Vec3): Vec3 => {
    // the cape maps with the torso, shoulder plates with their upper arm
    const k = part === PART.cape ? PART.torso : part >= PART.padL ? part - PART.padL + PART.armL : part;
    const l = endScale(build, k, sub(p, STD_PIV[PIV_OF[k]]));
    return add(piv[PIV_OF[k]], rotX(boneStretch(k, l, boneScale(build, k)), restPitch(build, k)));
  };
  piv[0] = add(FIG_PIV[0], [0, rise, 0]);
  piv[4] = add(FIG_PIV[4], [0, rise, 0]);
  piv[5] = add(FIG_PIV[5], [0, rise, 0]);
  for (const [child, parent] of [
    [1, PART.torso],
    [2, PART.torso],
    [3, PART.torso],
    [11, PART.torso],
    [6, PART.armL],
    [7, PART.armR],
    [8, PART.legL],
    [9, PART.legR],
    [10, PART.forearmR],
  ] as const)
    piv[child] = place(parent, STD_PIV[child]);
  return { build, piv, map: place };
}
