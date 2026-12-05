// Demo director: the boss walks a circle, slams and roars on cue; auto sequence or the viewer's buttons. No DOM.
import { type Signal, signal } from '@preact/signals';
import { B_STRIDE, type BruteAct, type BruteRig } from '@wc3dev/brute';
import * as THREE from 'three/webgpu';
import { DUR, HIT_T, PATH_R, ROAR_T, SEQ, T_WALK } from './data/demo.ts';

/** Timed moments of the one-shot acts. */
export interface DirectorCues {
  /** The slam lands at p (on the ground). */
  impact(p: THREE.Vector3): void;
  roar(): void;
}
export interface Director {
  /** Read by the HUD: current act and whether the auto demo runs. */
  readonly ui: { act: Signal<BruteAct>; auto: Signal<boolean> };
  /** Button press: leaves auto mode; pressing the running slam / roar again restarts it. */
  choose(a: BruteAct): void;
  toggleAuto(): void;
  /** Per frame: sequence, root motion around the circle, rig pose, timed cues. */
  step(dt: number): void;
}

const isOneShot = (a: BruteAct): a is keyof typeof DUR => a in DUR;

/** Director state: the rig, its cues, the HUD signals and the sequence clock. */
interface State {
  rig: BruteRig;
  cue: DirectorCues;
  ui: Director['ui'];
  seqI: number;
  seqT: number;
  pathA: number;
  /** loop act a one-shot returns to */
  ret: BruteAct;
  hit: boolean;
  roared: boolean;
}

function play(S: State, a: BruteAct): void {
  const prev = S.rig.act;
  if (isOneShot(a) && (prev === 'walk' || prev === 'idle')) S.ret = prev;
  S.rig.play(a);
  S.hit = false;
  S.roared = false;
  S.ui.act.value = a;
}

function autoTick(S: State, dt: number): void {
  S.seqT += dt;
  const [a, hold] = SEQ[S.seqI];
  const done = isOneShot(a) ? (S.rig.act === a ? S.rig.actT >= DUR[a] : S.seqT > 0.5) : S.seqT >= hold;
  if (!done) return;
  S.seqI = (S.seqI + 1) % SEQ.length;
  S.seqT = 0;
  play(S, SEQ[S.seqI][0]);
}

const hit = new THREE.Vector3();
const fwd = new THREE.Vector3();
function cues(S: State): void {
  const { rig } = S;
  const a = rig.act;
  if (a === 'attack' && rig.actT >= HIT_T && !S.hit) {
    S.hit = true;
    S.cue.impact(rig.hands(hit).addScaledVector(rig.root.getWorldDirection(fwd), 0.4).setY(0));
  }
  if (a === 'roar' && rig.actT >= ROAR_T && !S.roared) {
    S.roared = true;
    S.cue.roar();
  }
  if (isOneShot(a) && rig.actT >= DUR[a] && !S.ui.auto.value) play(S, S.ret);
}

const SPEED = (2 * B_STRIDE) / T_WALK;

export function createDirector(rig: BruteRig, cue: DirectorCues): Director {
  const ui = { act: signal<BruteAct>('walk'), auto: signal(true) };
  const S: State = { rig, cue, ui, seqI: 0, seqT: 0, pathA: 0, ret: 'walk', hit: false, roared: false };
  play(S, 'walk');
  return {
    ui,
    choose(a) {
      ui.auto.value = false;
      if (a === rig.act && isOneShot(a)) {
        rig.restart();
        S.hit = false;
        S.roared = false;
      } else play(S, a);
    },
    toggleAuto() {
      ui.auto.value = !ui.auto.value;
      if (!ui.auto.value) return;
      S.seqI = 0;
      S.seqT = 0;
      play(S, SEQ[0][0]);
    },
    step(dt) {
      if (ui.auto.value) autoTick(S, dt);
      S.pathA += (SPEED * rig.walkW * dt) / PATH_R;
      rig.root.position.set(PATH_R * Math.cos(S.pathA), 0, PATH_R * Math.sin(S.pathA));
      rig.root.rotation.y = -S.pathA;
      rig.update(dt, SPEED * dt);
      cues(S);
    },
  };
}
