// The shadow of the dead star on the ground, with two lanes of sun left through it. Asked for frame by frame.
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { vec4Dial } from '../sky/cosmos-ink.ts';
import { duskFloor } from './eclipse-ink.ts';

export class Eclipse {
  readonly group = new T.Group();
  private readonly at = vec4Dial();
  private readonly mood = vec4Dial();
  private readonly corner = uniform(new T.Vector2());
  private readonly floor = duskFloor(this.at, this.mood, this.corner);
  private dark = false;

  constructor() {
    this.group.add(this.floor);
  }
  /** Its shadow `r` metres round (x, z), `dark` 0..1; lanes along `yaw` as bright as `lane`, `tense` 0..1. */
  shade(x: number, z: number, r: number, dark: number, yaw: number, lane: number, tense: number, t: number): void {
    if (dark <= 0.01) return;
    this.dark = true;
    this.at.value.set(x, z, r, dark);
    this.mood.value.set(yaw, lane, tense, t);
    this.corner.value.set(Math.round(x), Math.round(z));
  }
  end(): void {
    this.floor.visible = this.dark;
    this.dark = false;
  }
}
