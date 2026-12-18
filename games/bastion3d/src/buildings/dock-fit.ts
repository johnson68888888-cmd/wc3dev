// Place the intact harbour, signal mast and independent shore battery before baking LOD and shadow bounds.
import type { BufferGeometry } from 'three/webgpu';
import { COAST_GUN as gun, PORT } from '../data/shots.ts';

export function fitPort(model: string, geo: BufferGeometry): void {
  const { scale: s, x, z, quay, mast } = PORT;
  if (model === 'dock') geo.scale(s, s, s).translate(x, 0, z);
  if (model === 'gun') geo.scale(gun.scale, gun.scale, gun.scale);
  // Undo the baked sockets. Only the mast rides on the harbour deck. The piles start at ground level.
  if (model === 'quay') {
    geo.translate(-0.76, -0.37, -0.21).scale(quay, quay, quay).translate(gun.x, 0, gun.z);
    // Extend only the foot of each timber so the diagonal braces clear the rear rail.
    const p = geo.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      p.setY(i, y + PORT.lift * Math.max(0, Math.min(1, y / 0.48)));
    }
  }
  if (model === 'mast')
    geo
      .translate(1.07, -0.47, 0.91)
      .scale(mast, mast, mast)
      .translate(x - 1.07 * s, 0.47 * s, z - 0.91 * s);
}
