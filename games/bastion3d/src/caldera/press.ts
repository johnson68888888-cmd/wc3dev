// Bends the mountain lord into the blow that brings his stones down: the raised-arm clip gives way to the slam pose
// of his fissure clip, then back.
import type { AnimationAction } from 'three/webgpu';
import type { Spell } from '../data/caldera.ts';
import { pressAt } from '../data/caldera-beat.ts';

/** Second of the fissure clip with his weight fully down. */
const DOWN = 1.65;

/** Sets the weights of the running cast's clip and the `slam` clip; call before the mixer updates. */
export function press(main: AnimationAction, slam: AnimationAction, spell: Spell | undefined, age: number): void {
  const w = pressAt(spell, age);
  if (main === slam) {
    main.weight = 1;
    return;
  }
  main.weight = 1 - w;
  if (spell !== 'Barrage') return;
  slam.stopFading();
  slam.enabled = slam.paused = true;
  slam.weight = w;
  slam.time = DOWN;
  slam.play();
}
