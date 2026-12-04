// Demo director: the boss walks a circle, slams and roars on cue; auto sequence or the viewer's buttons.
import { signal } from '@preact/signals';
import { B_STRIDE, type BruteAct, BruteRig } from '@wc3dev/brute';
import * as THREE from 'three/webgpu';
import { DUR, HIT_T, PATH_R, ROAR_T, SEQ, T_WALK } from './data/demo.ts';
import { breath, footstep, impact } from './fx.ts';
import { M } from './mats.ts';
import { Snd } from './sound.ts';
import { scene } from './stage.ts';
import { GU } from './uniforms.ts';

export const rig = new BruteRig({ step: footstep, breath }, { mats: M, uTime: GU.uTime, uRage: GU.uRage });
scene.add(rig.root);

/** Read by the HUD: current act and whether the auto demo runs. */
export const ui = { act: signal<BruteAct>('walk'), auto: signal(true) };
const D = { seqI: 0, seqT: 0, pathA: 0, ret: 'walk' as BruteAct, hit: false, roared: false };
const isOneShot = (a: BruteAct): a is keyof typeof DUR => a in DUR;

function play(a: BruteAct): void {
  const prev = rig.act;
  if (isOneShot(a) && (prev === 'walk' || prev === 'idle')) D.ret = prev;
  rig.play(a);
  D.hit = false;
  D.roared = false;
  ui.act.value = a;
}
play('walk');

/** Button press: leaves auto mode; pressing the running slam / roar again restarts it. */
export function choose(a: BruteAct): void {
  ui.auto.value = false;
  if (a === rig.act && isOneShot(a)) {
    rig.restart();
    D.hit = false;
    D.roared = false;
  } else play(a);
}
export function toggleAuto(): void {
  ui.auto.value = !ui.auto.value;
  if (!ui.auto.value) return;
  D.seqI = 0;
  D.seqT = 0;
  play(SEQ[0][0]);
}

function autoTick(dt: number): void {
  D.seqT += dt;
  const [a, hold] = SEQ[D.seqI];
  const done = isOneShot(a) ? (rig.act === a ? rig.actT >= DUR[a] : D.seqT > 0.5) : D.seqT >= hold;
  if (!done) return;
  D.seqI = (D.seqI + 1) % SEQ.length;
  D.seqT = 0;
  play(SEQ[D.seqI][0]);
}

const _hit = new THREE.Vector3();
const _fwd = new THREE.Vector3();
function cues(): void {
  const a = rig.act;
  if (a === 'attack' && rig.actT >= HIT_T && !D.hit) {
    D.hit = true;
    rig.hands(_hit).addScaledVector(rig.root.getWorldDirection(_fwd), 0.4).setY(0);
    impact(_hit);
  }
  if (a === 'roar' && rig.actT >= ROAR_T && !D.roared) {
    D.roared = true;
    Snd.roar();
  }
  if (isOneShot(a) && rig.actT >= DUR[a] && !ui.auto.value) play(D.ret);
}

/** Per frame: sequence, root motion around the circle, rig pose, timed cues. */
export function stepDemo(dt: number): void {
  if (ui.auto.value) autoTick(dt);
  const speed = (2 * B_STRIDE) / T_WALK;
  D.pathA += (speed * rig.walkW * dt) / PATH_R;
  rig.root.position.set(PATH_R * Math.cos(D.pathA), 0, PATH_R * Math.sin(D.pathA));
  rig.root.rotation.y = -D.pathA;
  rig.update(dt, speed * dt);
  cues();
}
