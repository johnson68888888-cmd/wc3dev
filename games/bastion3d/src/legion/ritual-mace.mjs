// The king's mace waits planted beside his throne. He draws it once he stands; his fist slides down to the grip.
import * as T from 'three/webgpu';
import { DRAW } from '../data/rise.ts';
import { ease } from './geometry.mjs';

/** Metres of its foot in the ground, and how far down it starts. */
const DEEP = 0.35;
const BURIED = 6.4;
const m = new T.Matrix4();
const one = new T.Vector3();

export class Mace {
  /** `sample` poses `root` as at the moment of the grab. */
  constructor(held, root, frame, sample) {
    this.handle = root.getObjectByName('Handle');
    this.grip = this.handle.parent;
    this.home = this.handle.position.clone();
    this.size = this.handle.scale.clone();
    this.frame = frame;
    sample();
    frame.updateWorldMatrix(true, true);
    const floor = frame.getWorldPosition(one).y;
    const box = new T.Box3().setFromObject(held);
    const rig = root.scale.x;
    /** How much higher than its grip he takes hold of it. */
    this.slide = (floor - DEEP - box.min.y) / rig;
    this.slip(1);
    this.handle.updateWorldMatrix(true, false);
    m.copy(frame.matrixWorld).invert().multiply(this.handle.matrixWorld);
    this.at = new T.Vector3();
    this.turn = new T.Quaternion();
    this.scale = new T.Vector3();
    m.decompose(this.at, this.turn, this.scale);
    // it stands upright, whatever the last degrees of his wrist
    const up = new T.Vector3(0, 1, 0);
    this.turn.premultiply(new T.Quaternion().setFromUnitVectors(up.clone().applyQuaternion(this.turn), up));
  }

  slip(k) {
    this.handle.position.copy(this.home);
    this.handle.position.y += this.slide * k;
  }

  /** `raise` 0..1 out of the ground, `fade` back into it. */
  step(exit, raise, fade) {
    const { handle, grip, frame, at, turn, scale } = this;
    if (exit < DRAW.grab) {
      if (handle.parent !== frame) frame.add(handle);
      handle.position.copy(at);
      handle.position.y -= BURIED * (1 - raise * (1 - fade));
      handle.quaternion.copy(turn);
      handle.scale.copy(scale);
      return;
    }
    if (handle.parent !== grip) {
      grip.add(handle);
      handle.quaternion.identity();
      handle.scale.copy(this.size);
    }
    this.slip(1 - ease((exit - DRAW.pull - 0.12) / (DRAW.held - DRAW.pull - 0.12)));
  }

  /** Where it is, for the body that takes over; gone from the stage. */
  leave() {
    this.handle.updateWorldMatrix(true, false);
    this.handle.removeFromParent();
    return this.handle.matrixWorld.clone();
  }
}
