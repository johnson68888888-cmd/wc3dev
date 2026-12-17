// Draw the frost sword’s recent edge positions in the shared attack batch.
import { INK, FROST_WAKE as WAKE } from '../data/forge-art.ts';
import { ribbonPoint } from '../fx/strike-batch.ts';
import type { ForgePen } from './forge-pen.ts';
import type { FrostTrace } from './frost-trace.ts';

// Each cross-section runs along the blade, with a narrow secondary thread just inside the cutting edge.
export function frostArc(trace: FrostTrace, p: ForgePen, k: number): void {
  if (trace.count < 2) return;
  for (let j = 0; j < 2; j++) {
    const ink = j === 0 ? INK.wake : INK.frostfire;
    const power = j === 0 ? k * 0.44 : k * 0.38;
    for (let i = 0; i < trace.count; i++) {
      const f = trace.recent(i);
      const age = (p.time - f.time) / WAKE.span;
      const fade = 1 - age;
      const width = j === 0 ? 0.345 * fade ** 0.69 : 0.036 * fade;
      const d = j === 0 ? 1.018 - width : 0.79 + 0.084 * age + 0.037 * Math.sin(age * 8);
      const ox = f.origin.x + f.axis.x * d;
      const oy = f.origin.y + f.axis.y * d;
      const oz = f.origin.z + f.axis.z * d;
      ribbonPoint(!i, ox, oy, oz, f.axis.x * width, f.axis.y * width, f.axis.z * width, ink, power * fade);
    }
  }
}
