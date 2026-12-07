// Hero gaits (TSL) for figure crowdPosition: ready stance, march, aimed shots with re-spanning, and the cast poses.
import { type CrowdAnim, type PoseAngles, strideKnees } from '@wc3dev/figure';
import { clamp, exp, float, fract, If, max, mix, sin, smoothstep, step } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { ANIM, HERO_ANIM } from './anim-mode.ts';
import { CORPSE_SINK, HERO_VIEW, UNIT_VIEW } from './data/view.ts';
import { GU } from './uniforms.ts';

type F = THREE.Node<'float'>;
type Num = F | number;
type Key =
  | 'armL'
  | 'armR'
  | 'armLz'
  | 'armRz'
  | 'elbowL'
  | 'elbowR'
  | 'kneeL'
  | 'kneeR'
  | 'lean'
  | 'roll'
  | 'headX'
  | 'legL'
  | 'legR'
  | 'sink'
  | 'cape'
  | 'capeWave';
type Pose = Partial<Record<Key, Num>>;

/** Rest values the cast poses blend back into (the ready stance without its breathing): the left hand steadies the
 * arbalest's fore end, the right holds the grip low; the arbalest rides the right forearm (arm + elbow angle). */
const READY = {
  armL: -0.35,
  armLz: -0.3,
  elbowL: 1.0,
  armR: -0.25,
  armRz: -0.05,
  elbowR: 0.45,
  lean: 0.03,
  legL: 0.06,
  legR: -0.08,
  kneeL: 0.08,
  kneeR: 0.12,
  cape: 0.05,
};

/** Assigns pose p, blended toward the ready stance by `out` (0 = p, 1 = ready). */
function put(A: PoseAngles, p: Pose, out: F): void {
  for (const k of Object.keys(p) as Key[]) {
    const v = p[k] as Num;
    A[k].assign(mix(v, (READY as Record<string, number>)[k] ?? 0, out));
  }
}

function ready(A: PoseAngles, vr: F): void {
  const t = GU.uTime.add(vr.mul(20));
  const br = sin(t.mul(1.7));
  put(A, READY, float(0));
  A.lean.assign(br.mul(0.015).add(0.03));
  A.armR.assign(br.mul(0.03).sub(0.25));
  A.headX.assign(sin(t.mul(0.37)).mul(0.08));
  A.roll.assign(sin(t.mul(0.29)).mul(0.025));
  A.cape.assign(sin(t.mul(0.8)).mul(0.03).add(0.05));
  A.capeWave.assign(0.04);
  A.capePh.assign(t.mul(1.8));
}

function march(A: PoseAngles, ph: F): void {
  const s = sin(ph);
  A.legL.assign(s.mul(0.6));
  A.legR.assign(s.mul(-0.6));
  A.armL.assign(s.mul(0.05).sub(0.55));
  A.elbowL.assign(0.85);
  A.armLz.assign(-0.25);
  A.armR.assign(s.mul(-0.05).sub(0.4));
  A.elbowR.assign(0.5);
  A.lean.assign(0.1);
  strideKnees(A, ph, 0.75);
  A.roll.assign(s.mul(0.035));
  A.cape.assign(s.abs().mul(0.08).add(0.3));
  A.capeWave.assign(0.12);
  A.capePh.assign(ph.add(GU.uTime.mul(3)));
}

/** Aimed shot: kick at the release, then the left hand drops to re-span the prod and comes back to aim. */
function shoot(A: PoseAngles, mt: F, vr: F): void {
  const u = fract(mt.div(UNIT_VIEW.shotPose).add(vr));
  const kick = exp(u.mul(-12));
  const span = smoothstep(0.25, 0.4, u).mul(smoothstep(0.62, 0.8, u).oneMinus());
  A.armR.assign(kick.mul(0.2).sub(0.95).add(span.mul(0.12)));
  A.elbowR.assign(kick.mul(0.12).add(0.53));
  A.armL.assign(kick.mul(0.15).sub(1.0).add(span.mul(0.55)));
  A.elbowL.assign(span.mul(0.7).add(0.5));
  A.armLz.assign(span.mul(-0.25).sub(0.08));
  A.kneeL.assign(0.15);
  A.kneeR.assign(0.25);
  A.lean.assign(kick.mul(-0.1).add(span.mul(0.06)));
  A.headX.assign(span.mul(0.2));
  A.legL.assign(0.2);
  A.legR.assign(-0.25);
  A.cape.assign(kick.mul(0.18).add(0.08));
  A.capeWave.assign(kick.mul(0.12));
  A.capePh.assign(mt.mul(12));
}

function fall(A: PoseAngles, mt: F): void {
  const f = clamp(mt.mul(2.2), 0, 1);
  A.fall.assign(f.mul(f).mul(-1.5));
  A.armL.assign(f.mul(-2.3));
  A.armR.assign(f.mul(-2.0));
  A.elbowL.assign(f.mul(0.6));
  A.elbowR.assign(f.mul(0.3));
  A.legL.assign(f.mul(0.25));
  A.kneeL.assign(f.mul(0.6));
  A.kneeR.assign(f.mul(0.3));
  A.headX.assign(f.mul(-0.4));
  A.cape.assign(f.mul(-0.6));
  A.sink.assign(max(mt.sub(CORPSE_SINK.after), 0).mul(CORPSE_SINK.crowd));
}

/** Cast timing: charge 0..1 up to the release, recoil decaying after it, blend-out over the last 40 %. */
function phases(mt: F, d: { release: number; dur: number }): { c: F; rec: F; out: F } {
  const c = smoothstep(0, d.release, mt);
  const rec = step(d.release, mt).mul(exp(max(mt.sub(d.release), 0).mul(-6)));
  return { c, rec, out: smoothstep(d.dur * 0.6, d.dur, mt) };
}

/** 穿刺箭: braced lunge drawing the bolt back, a hard kick at the release. */
function pierce(A: PoseAngles, mt: F): void {
  const { c, rec, out } = phases(mt, HERO_VIEW.cast.pierce);
  put(
    A,
    {
      armR: c.mul(-0.4).sub(0.6).sub(rec.mul(0.2)),
      elbowR: c.mul(0.1).add(0.45),
      armL: c.mul(-0.4).sub(0.65).sub(rec.mul(0.15)),
      elbowL: c.mul(-0.4).add(0.95),
      armLz: -0.1,
      lean: c.mul(-0.1).sub(rec.mul(0.1)),
      roll: c.mul(0.07),
      headX: c.mul(-0.08),
      legL: c.mul(0.45),
      kneeL: c.mul(0.15).add(0.08),
      legR: c.mul(-0.4),
      kneeR: c.mul(0.5).add(0.1),
      sink: c.mul(0.05),
      cape: rec.mul(0.55).add(0.1),
      capeWave: rec.mul(0.25),
    },
    out,
  );
  A.capePh.assign(mt.mul(16));
}

/** 火雨: aims high over the horde and looses into the sky. */
function flare(A: PoseAngles, mt: F): void {
  const { c, rec, out } = phases(mt, HERO_VIEW.cast.flare);
  put(
    A,
    {
      armR: c.mul(-1.2).sub(0.55).sub(rec.mul(0.3)),
      elbowR: 0.5,
      armL: c.mul(-1.1).sub(0.6).sub(rec.mul(0.25)),
      elbowL: c.mul(-0.4).add(0.9),
      armLz: -0.15,
      lean: c.mul(-0.26).sub(rec.mul(0.08)),
      headX: c.mul(-0.45),
      legL: c.mul(0.3),
      kneeL: c.mul(0.2).add(0.08),
      legR: c.mul(-0.32),
      kneeR: c.mul(0.3).add(0.1),
      cape: rec.mul(0.4).add(c.mul(0.12)),
      capeWave: rec.mul(0.2),
    },
    out,
  );
  A.capePh.assign(mt.mul(14));
}

/** 破晓: crouches over the arbalest, then thrusts it overhead; the cloak billows with the burst. */
function dawn(A: PoseAngles, mt: F): void {
  const { c, rec, out } = phases(mt, HERO_VIEW.cast.dawn);
  const up = step(HERO_VIEW.cast.dawn.release, mt);
  const crouch = c.mul(up.oneMinus());
  put(
    A,
    {
      armR: mix(crouch.mul(0.35).sub(0.25), -2.85, up),
      elbowR: mix(crouch.mul(0.4).add(0.45), 0.25, up),
      armL: mix(crouch.mul(0.3).sub(0.35), -2.7, up),
      elbowL: mix(crouch.mul(0.3).add(1.0), 0.35, up),
      armLz: mix(-0.3, 0.35, up),
      armRz: mix(-0.05, -0.3, up),
      lean: mix(crouch.mul(0.35), -0.18, up),
      headX: mix(crouch.mul(0.45), -0.45, up),
      legL: mix(crouch.mul(-0.45), 0.12, up),
      kneeL: mix(crouch.mul(0.9), 0.05, up),
      legR: mix(crouch.mul(-0.45), -0.12, up),
      kneeR: mix(crouch.mul(0.9), 0.05, up),
      sink: crouch.mul(0.12),
      cape: rec.mul(0.9).add(up.mul(0.2)),
      capeWave: rec.mul(0.35).add(0.05),
    },
    out,
  );
  A.capePh.assign(mt.mul(10));
}

/** The hero's `crowdPosition` pose: sim modes (move / attack / die / idle), then the view-only cast modes. */
export function heroPose(A: PoseAngles, { ph, mode, mt, vr }: CrowdAnim): void {
  If(mode.lessThan(ANIM.move + 0.5), () => march(A, ph))
    .ElseIf(mode.lessThan(ANIM.attack + 0.5), () => shoot(A, mt, vr))
    .ElseIf(mode.lessThan(ANIM.die + 0.5), () => fall(A, mt))
    .ElseIf(mode.lessThan(ANIM.idle + 0.5), () => ready(A, vr))
    .ElseIf(mode.lessThan(HERO_ANIM.pierce + 0.5), () => pierce(A, mt))
    .ElseIf(mode.lessThan(HERO_ANIM.flare + 0.5), () => flare(A, mt))
    .Else(() => dawn(A, mt));
}
