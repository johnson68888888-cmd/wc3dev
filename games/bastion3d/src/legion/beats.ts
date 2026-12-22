// Beats of a boss's entrance. The stage reports them; whoever plays sound and shakes the camera listens, so that the
// building views need neither.
import type { RiseSound } from '../data/rise.ts';

type Listener = (sound: RiseSound, x: number, z: number, power: number) => void;
let listener: Listener | undefined;
export function onStageBeat(f: Listener): void {
  listener = f;
}
export const stageBeat: Listener = (sound, x, z, power) => listener?.(sound, x, z, power);
