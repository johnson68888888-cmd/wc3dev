// The corpse king as one more fighter of the horde's table: his five blows, the three stages of his rage, the poses of
// his clips and the points his rot hangs on. Used by horde.mjs and barracks.mjs.
import * as T from 'three';
import { BOSS_GLB } from '../../../games/bastion3d/src/data/boss-glb.ts';

export const ID = 'king';
const UNIT = 'core:plague-king';
export const ART = 'plague-king';
/** Poses of the slam, the roar, the rush with the slam that ends it, and the nova. They follow the common 80. */
const FRAMES = [72, 72, 64, 72];
/** Seconds of the rush: he lowers himself, runs, and strikes out of the run. */
const RUSH = { from: 0.3, to: 1.45, hit: 1.6, long: 2.6 };
const NOVA = { hit: 1.3, long: 2.7 };
/** How far off he sees somebody to call out, metres. */
const SIGHT = 16;
const round = (v) => +v.toFixed(4);
const line = (n, at) => Array.from({ length: n + 1 }, (_, i) => round(at(i / n)));

const move = (name, look, clip, seconds, more) => ({
  ...{ name, look, clip, seconds, cd: 0, troops: false, pick: false, lift: [], beat: [], curve: [0, 1] },
  ...more,
});
const FLAT = { fix: true, single: false, fire: false };
/** His five blows. `heard` numbers the sounds. */
function blows({ BOSS_DEF: D, BOSS_PHASE: P, stats }, heard) {
  const slam = { ...FLAT, kind: 'strike', x: D.reach, r: D.impactR, amount: stats.dmg, wall: stats.bdmg };
  const echo = {
    ...FLAT,
    kind: 'echo',
    x: D.reach,
    inner: D.impactR,
    r: P.echoR,
    amount: P.echoDmg,
    wall: 0,
    stage: 2,
  };
  const roar = (at) => ({ ...FLAT, time: at, kind: 'wake', x: 0, r: D.wakeR });
  return [
    move('砸地', 'heave', 0, D.attackDur, {
      cd: D.attackDur + D.atkCd,
      events: [
        { ...slam, time: D.impactAt },
        { ...echo, time: P.echoAt },
      ],
      sound: [
        [0, heard('cast-king-heave'), false],
        [D.impactAt, heard('cast-king-hit'), true],
        [P.echoAt, heard('cast-king-echo'), true],
      ],
    }),
    move('瘟疫咆哮', 'bellow', 1, D.roarDur, {
      ...{ cd: D.roarEvery, range: SIGHT, near: 1.8 },
      events: [roar(D.roarAt)],
      sound: [[0.12, heard('cast-king-roar'), false]],
    }),
    move('蛮冲', 'rush', 2, RUSH.long, {
      ...{ cd: P.chargeCd, range: P.chargeMax, near: P.chargeMin, troops: true, stage: 2 },
      ...{ rush: [RUSH.from, RUSH.to], dash: round(stats.spd * P.chargeSpd * P.chargeDur) },
      events: [{ ...slam, time: RUSH.hit }],
      sound: [
        [0, heard('cast-king-rush'), false],
        [RUSH.hit, heard('cast-king-crash'), true],
      ],
    }),
    move('唤起近卫', 'muster', 1, D.roarDur, {
      ...{ range: SIGHT, stage: 2 },
      events: [{ ...FLAT, time: 0.9, kind: 'muster', x: 0, r: P.guardRing }],
      sound: [
        [0, heard('cast-king-summon'), false],
        [0.3, heard('cast-king-roar'), false],
      ],
    }),
    move('死亡新星', 'nova', 3, NOVA.long, {
      ...{ cd: P.novaCd, range: P.novaR - 1, stage: 3 },
      events: [{ ...FLAT, time: NOVA.hit, kind: 'nova', x: 0, r: P.novaR, amount: P.novaUnitDmg, wall: P.novaBldDmg }],
      sound: [
        [0, heard('cast-king-heave'), false],
        [NOVA.hit, heard('cast-king-nova'), true],
      ],
    }),
  ];
}
/** His row in the table of moves. */
export function kin(web, clips, heard) {
  const { BOSS_DEF: D, BOSS_PHASE: P } = web;
  return {
    ...{ unit: UNIT, also: [], id: ID, height: BOSS_GLB.height, range: D.solReach, sight: SIGHT },
    ...{ hue: [0.35, 1, 0.08], ranged: false, double: false, clips, frames: FRAMES },
    feet: [
      [BOSS_GLB.stepPhases[0], 0.55, 0.62],
      [BOSS_GLB.stepPhases[1], 0.55, -0.62],
    ],
    reign: {
      ...{ rage: [P.p2Hp, P.p3Hp], pace: P.p3Spd, haste: round(D.atkCd * (1 - P.p3AtkMul)) },
      ...{ guards: P.p2Guards, ring: P.guardRing, wait: 2 },
    },
    moves: blows(web, heard),
  };
}
const HANDS = {
  HandR: 'mixamorig:RightHandMiddle2',
  HandL: 'mixamorig:LeftHandMiddle2',
  ArmR: 'forearm_r',
  ArmL: 'forearm_l',
};
const TRUNK = { Head: 'head', Crown: 'mixamorig:HeadTop_End', Chest: 'chest', Belly: 'mixamorig:Spine', Hip: 'pelvis' };
const FEET = { FootR: 'mixamorig:RightToeBase', FootL: 'mixamorig:LeftToeBase' };
export const POINTS = Object.fromEntries(
  Object.entries({ ...HANDS, ...TRUNK, ...FEET }).map(([k, bone]) => [k, [bone, 0, 0, 0]]),
);
/**
 * His clips after the common four, two of them mixed out of others: the rush runs and falls into the blow, the nova
 * draws itself together as if to heave and bursts open in the roar.
 */
export function* poses(m) {
  const mixer = new T.AnimationMixer(m.scene);
  const act = (name) => {
    const a = mixer.clipAction(m.animations.find((c) => c.name === name));
    a.play();
    a.setEffectiveWeight(0);
    return a;
  };
  const all = Object.fromEntries(['Walk', 'Attack', 'Die', 'Idle', 'Roar', 'Charge'].map((n) => [n, act(n)]));
  /** Shares of clips by weight. */
  const show = (mix) => {
    for (const a of Object.values(all)) a.setEffectiveWeight(0);
    for (const [name, at, w] of mix) {
      const long = all[name].getClip().duration;
      all[name].time = Math.min(name === 'Charge' ? at % 1 : at, 0.999999) * long;
      all[name].setEffectiveWeight(w);
    }
    mixer.update(0);
    m.scene.updateMatrixWorld(true);
  };
  const ease = (x) => {
    const v = Math.min(1, Math.max(0, x));
    return v * v * (3 - 2 * v);
  };
  let frame = 0;
  for (const name of ['Walk', 'Attack', 'Die', 'Idle'])
    for (const at of line(19, (u) => u)) {
      show([[name, at, 1]]);
      yield frame++;
    }
  for (const name of ['Attack', 'Roar'])
    for (const at of line(FRAMES[0] - 1, (u) => u)) {
      show([[name, at, 1]]);
      yield frame++;
    }
  for (const u of line(FRAMES[2] - 1, (v) => v)) {
    const t = u * RUSH.long;
    const run = ease(t / RUSH.from) * (1 - ease((t - RUSH.to + 0.2) / 0.28));
    // The arms go up in the last strides; the blow itself is the second half of the slam.
    const blow =
      t < RUSH.hit
        ? 0.34 + 0.16 * ease((t - RUSH.to + 0.25) / 0.4)
        : 0.5 + (0.5 * (t - RUSH.hit)) / (RUSH.long - RUSH.hit);
    const crouch = t < RUSH.from ? 0.16 * ease(t / RUSH.from) : blow;
    show([
      ['Charge', t / 0.62, run],
      ['Attack', crouch, 1 - run],
    ]);
    yield frame++;
  }
  for (const u of line(FRAMES[3] - 1, (v) => v)) {
    const t = u * NOVA.long;
    const open = ease((t - NOVA.hit + 0.16) / 0.24);
    show([
      ['Attack', 0.42 * ease(t / (NOVA.hit - 0.1)), 1 - open],
      ['Roar', 0.18 + 0.82 * Math.max(0, (t - NOVA.hit + 0.16) / (NOVA.long - NOVA.hit + 0.16)), open],
    ]);
    yield frame++;
  }
}
