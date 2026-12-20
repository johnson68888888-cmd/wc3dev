// Minimap neutral camps and map landmarks: uncleared camps ringed by tier colour, landmarks as diamonds (held,
// free, unopened treasure), painted over the fog of war (minimap.ts).
import { TAU } from '@wc3dev/core';
import { MINIMAP as MM } from '../data/view.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { G } from '../sim/game-state.ts';
import { N } from '../world/grid.ts';
import { campVisible, worldToMini } from './minimap-logic.ts';

type Ctx = CanvasRenderingContext2D;

/** Uncleared neutral camps as rings coloured by tier (one stroke per tier), over the fog like WC3 creep camps. */
export function drawCamps(ctx: Ctx, scale: number): void {
  const px = (w: number): number => worldToMini(w, N, scale);
  const bossCamp = guardian();
  for (let t = 0; t < MM.camp.length; t++) {
    const rings = new Path2D();
    let any = false;
    for (const c of G.camps) {
      if (!campVisible(c.left) || Math.min(c.tier, MM.camp.length - 1) !== t) continue;
      const extra = refillPulse(c.refilledAt);
      const guardian = c === bossCamp;
      const r = MM.campR * (guardian ? 1.8 : 1) + extra;
      if (guardian) {
        rings.moveTo(px(c.x), px(c.z) - r);
        rings.lineTo(px(c.x) + r, px(c.z));
        rings.lineTo(px(c.x), px(c.z) + r);
        rings.lineTo(px(c.x) - r, px(c.z));
        rings.closePath();
      }
      rings.moveTo(px(c.x) + r, px(c.z));
      rings.arc(px(c.x), px(c.z), r, 0, TAU);
      any = true;
    }
    if (!any) continue;
    ctx.strokeStyle = MM.camp[t] as string;
    ctx.lineWidth = 1.5;
    ctx.stroke(rings);
  }
}

/** Landmarks as diamonds over the fog: ours, free, or an unopened treasure (opened ones vanish). */
export function drawSites(ctx: Ctx, scale: number): void {
  const doc = LAYER.doc;
  if (!doc) return;
  const px = (w: number): number => worldToMini(w, N, scale);
  const r = MM.siteR;
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#000a';
  doc.sites.forEach((d, k) => {
    const own = G.scn.own[k];
    if (d.kind === 'cache' && own) return;
    const x = px(LAYER.sites[k].x);
    const z = px(LAYER.sites[k].z);
    ctx.fillStyle = d.kind === 'cache' ? MM.site.cache : own ? MM.site.ours : MM.site.free;
    ctx.beginPath();
    ctx.moveTo(x, z - r);
    ctx.lineTo(x + r, z);
    ctx.lineTo(x, z + r);
    ctx.lineTo(x - r, z);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });
}

function refillPulse(at: number): number {
  const pulse = MM.campPulse;
  const age = G.time - at;
  return at && age < pulse.seconds ? (pulse.grow * (1 - Math.cos((TAU * age) / pulse.period))) / 2 : 0;
}

function guardian() {
  return G.furnace ? G.camps[G.furnace.camp] : undefined;
}
