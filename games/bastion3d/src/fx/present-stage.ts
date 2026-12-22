// What a horde boss's entrance sounds like, and how hard it shakes the ground.
import { boomAt, crackAt, crashAt, groanAt, ruptureAt, slamAt, thumpAt } from '../audio/sound-at.ts';
import type { RiseSound } from '../data/rise.ts';
import { onStageBeat } from '../legion/beats.ts';
import { camShake } from '../render/camera.ts';

const SOUNDS: Record<RiseSound, (x: number, z: number) => void> = {
  slam: slamAt,
  crash: crashAt,
  crack: crackAt,
  groan: groanAt,
  rupture: ruptureAt,
  boom: boomAt,
  thump: (x, z) => thumpAt(x, z, 0.8),
};
export function presentStages(): void {
  onStageBeat((sound, x, z, power) => {
    SOUNDS[sound](x, z);
    camShake(power);
  });
}
