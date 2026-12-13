// Frost knight clip choice (view only, no three): from the hero's state each frame, which mocap clip plays on the
// legs and on the upper body, every clip's time, and the cross-fade weights the view hands to the animation mixer.
import { ANIM } from './anim-mode.ts';
import { KNIGHT, KNIGHT_CASTS, KNIGHT_CLIPS, KNIGHT_UPPER_ONLY, type KnightClip } from './data/knight.ts';

/** What the knight's soldier is doing this frame. */
export interface KnightIn {
  id: number;
  alive: boolean;
  /** Soldier.mode (anim-mode.ts ANIM) and its time s */
  mode: number;
  mt: number;
  /** s since the last blow, the attack cooldown left and the attack period (s) */
  shotT: number;
  cd: number;
  rate: number;
  /** game time of the last hit taken, and now */
  hitT: number;
  time: number;
  /** drawn ground speed, m/s */
  speed: number;
  /** playing crowd cast mode (hero-view.ts heroCastMode, -1 none) and s into it */
  cast: number;
  castT: number;
}

const N = KNIGHT_CLIPS.length;
const LAYERS = 2;
const { attack: ATK, hit: HIT, walk: WALK, fade: FADE } = KNIGHT;

/** Clip index by name. */
export const KCLIP = Object.fromEntries(KNIGHT_CLIPS.map((c, i) => [c, i])) as Record<KnightClip, number>;

/** Clip times (s) and, per layer (0 legs and sword arm, 1 upper body), the normalised weights (read by the view). */
export const KA = {
  t: new Float32Array(N),
  w: [new Float32Array(N), new Float32Array(N)],
  dur: new Float32Array(N).fill(1),
  /** the upper layer's clip and the legs' clip */
  cur: KCLIP.Idle,
  legs: KCLIP.Idle,
};
const raw = [new Float32Array(N), new Float32Array(N)];
const S = { id: -1, lastHit: -99, hitUntil: -99 };

/** Clip lengths (s), in KNIGHT_CLIPS order, once the model is loaded. */
export function knightAnimInit(durs: ArrayLike<number>): void {
  for (let i = 0; i < N; i++) KA.dur[i] = durs[i];
}

function pick(k: KnightIn): number {
  if (!k.alive) return KCLIP.Die;
  const cast = KNIGHT_CASTS[k.cast];
  if (cast) return KCLIP[cast.clip];
  if (k.mode === ANIM.attack) return KCLIP.Attack;
  if (k.mode === ANIM.move) return KCLIP[WALK.clip];
  if (k.hitT !== S.lastHit && k.time - k.hitT < HIT.window && k.time > S.hitUntil + HIT.gap)
    S.hitUntil = k.time + HIT.hold;
  S.lastHit = k.hitT;
  return k.time < S.hitUntil ? KCLIP.Hit : KCLIP.Idle;
}

/** Attack time that keeps the blow on the sim's shot, eased toward from the running time. */
function attackTime(k: KnightIn, dt: number): number {
  const dur = KA.dur[KCLIP.Attack];
  const rate = Math.max(ATK.minRate, k.rate);
  const per = dur / rate;
  const want = k.shotT < rate ? ATK.hit + k.shotT * per : ATK.hit - Math.max(0, k.cd) * per;
  const t = KA.t[KCLIP.Attack];
  let err = (want - t) % dur;
  if (err > dur / 2) err -= dur;
  if (err < -dur / 2) err += dur;
  return (t + dt * per + err * Math.min(1, dt * ATK.catchUp) + dur) % dur;
}

function advance(c: number, k: KnightIn, dt: number): void {
  const dur = KA.dur[c];
  const end = dur - 1e-3;
  const cast = KNIGHT_CASTS[k.cast];
  if (cast && c === KCLIP[cast.clip]) KA.t[c] = Math.min(end, cast.start + k.castT * cast.speed);
  else if (c === KCLIP.Die) KA.t[c] = Math.min(end, k.mt);
  else if (c === KCLIP.Hit) KA.t[c] = Math.min(end, KA.t[c] + dt);
  else if (c === KCLIP.Attack) KA.t[c] = attackTime(k, dt);
  else if (c === KCLIP[WALK.clip]) {
    const rate = Math.min(WALK.max, Math.max(WALK.min, k.speed / WALK.natural));
    KA.t[c] = (KA.t[c] + dt * rate) % dur;
  } else KA.t[c] = (KA.t[c] + dt) % dur;
}

function fadeOf(c: number): number {
  if (c === KCLIP.Attack || c === KCLIP.Slam) return FADE.strike;
  return c === KCLIP.Die || c === KCLIP.Snap ? FADE.cast : FADE.other;
}

function blend(layer: number, want: number, dt: number): void {
  const w = raw[layer];
  const step = dt / fadeOf(want);
  let sum = 0;
  for (let i = 0; i < N; i++) {
    const to = i === want ? 1 : 0;
    w[i] += Math.sign(to - w[i]) * Math.min(Math.abs(to - w[i]), step);
    sum += w[i];
  }
  for (let i = 0; i < N; i++) KA.w[layer][i] = w[i] / sum;
}

/** A new knight (spawn, revive): its first clip shows at once, no blend from the last one. */
function restart(k: KnightIn, c: number): void {
  S.id = k.id;
  S.lastHit = k.hitT;
  S.hitUntil = -99;
  KA.t.fill(0);
  for (let l = 0; l < LAYERS; l++) {
    raw[l].fill(0);
    raw[l][c] = 1;
  }
  KA.cur = c;
}

/** Per drawn frame, dt game s: picks the clips, advances their times and fades the weights. */
export function knightAnimStep(k: KnightIn, dt: number): void {
  const c = pick(k);
  if (k.id !== S.id) restart(k, c);
  if (c !== KA.cur) {
    if (c === KCLIP.Hit) KA.t[c] = 0;
    if (c === KCLIP.Attack && raw[0][c] < 0.01) KA.t[c] = k.shotT < k.rate ? ATK.hit - ATK.lead : ATK.fresh;
    KA.cur = c;
  }
  advance(c, k, dt);
  const upperOnly = KNIGHT_UPPER_ONLY.includes(KNIGHT_CLIPS[c]) && k.speed > KNIGHT.moving;
  KA.legs = upperOnly ? KCLIP[WALK.clip] : c;
  if (KA.legs !== c) advance(KA.legs, k, dt);
  blend(0, KA.legs, dt);
  blend(1, c, dt);
}
