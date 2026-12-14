// Minimap neutral camps: uncleared camps ringed by tier colour, painted over the fog of war (minimap.ts).
import { TAU } from '@wc3dev/core';
import { MINIMAP as MM } from '../data/view.ts';
import { G } from '../sim/game-state.ts';
import { N } from '../world/grid.ts';
import { campVisible, worldToMini } from './minimap-logic.ts';

type Ctx = CanvasRenderingContext2D;

/** Uncleared neutral camps as rings coloured by tier (one stroke per tier), over the fog like WC3 creep camps. */
export function drawCamps(ctx: Ctx, scale: number): void {
  const px = (w: number): number => worldToMini(w, N, scale);
  for (let t = 0; t < MM.camp.length; t++) {
    const rings = new Path2D();
    let any = false;
    for (const c of G.camps) {
      if (!campVisible(c.left) || Math.min(c.tier, MM.camp.length - 1) !== t) continue;
      rings.moveTo(px(c.x) + MM.campR, px(c.z));
      rings.arc(px(c.x), px(c.z), MM.campR, 0, TAU);
      any = true;
    }
    if (!any) continue;
    ctx.strokeStyle = MM.camp[t] as string;
    ctx.lineWidth = 1.5;
    ctx.stroke(rings);
  }
}
