// Keep the outer edge at the true combat radius. Only the inner row changes with reach.
import { RingGeometry } from 'three/webgpu';
import { Drape } from '../world/drape.ts';

const segments = 192;
export class RangeBand extends Drape {
  private reach = 0;
  private readonly width: number;
  constructor(width: number) {
    super(new RingGeometry(0.99, 1, segments).rotateX(-Math.PI / 2));
    this.width = width;
  }

  override lay(x: number, z: number, r: number): void {
    if (this.reach !== r) {
      const p = this.geo.getAttribute('position');
      const inner = Math.max(0, 1 - this.width / r);
      for (let i = 0; i <= segments; i++) {
        const j = i + segments + 1;
        p.setX(i, p.getX(j) * inner);
        p.setZ(i, p.getZ(j) * inner);
      }
      this.reach = r;
    }
    super.lay(x, z, r);
  }
}
