// Bounded history of the actual runeblade pose. Drop stale positions on a new swing or a discontinuity.
import { type Matrix4, Vector3 } from 'three/webgpu';
import { FROST_WAKE as WAKE } from '../data/forge-art.ts';

type Cut = { origin: Vector3; axis: Vector3; time: number };
export class FrostTrace {
  private readonly frames: Cut[] = Array.from({ length: WAKE.samples }, () => ({
    origin: new Vector3(),
    axis: new Vector3(),
    time: 0,
  }));
  private next = 0;
  count = 0;
  recent(i: number): Cut {
    return this.frames[(this.next + WAKE.samples - 1 - i) % WAKE.samples];
  }

  sample(world: Matrix4, now: number, active: boolean): void {
    if (!active) {
      this.count = 0;
      return;
    }
    if (this.count && this.recent(0).time === now) return;
    const frame = this.frames[this.next];
    frame.time = now;
    frame.origin.setFromMatrixPosition(world);
    frame.axis.setFromMatrixColumn(world, 1).multiplyScalar(WAKE.tip);
    if (this.count) {
      const last = this.recent(0);
      const gap = now - last.time;
      if (gap < 0 || gap > WAKE.gap || frame.origin.distanceToSquared(last.origin) > WAKE.maxTravel ** 2)
        this.count = 0;
    }
    this.next = (this.next + 1) % WAKE.samples;
    this.count = Math.min(this.count + 1, WAKE.samples);
    while (this.count > 1 && now - this.recent(this.count - 1).time > WAKE.span) this.count--;
  }
}
