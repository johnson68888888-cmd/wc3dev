// The neutral powers' domains on the minimap, over the fog of war: ground in each one's colour, its border, and its
// name once the player has seen the place.
import { DOMAIN, DOMAIN_INK } from '../data/domains.ts';
import { t } from '../i18n/t.ts';
import { domainWon } from '../scenario/domain-won.ts';
import { siteKnown } from '../scenario/site-known.ts';
import { DOMAINS, type DomainSpot, domainRounds, gDomain } from '../world/domain-ground.ts';
import { LAYOUT, N } from '../world/grid.ts';
import { explored } from '../world/vision.ts';
import { worldToMini } from './minimap-logic.ts';

type Ctx = CanvasRenderingContext2D;
/** One pixel per cell, painted once per map. */
export interface DomainCache {
  canvas: HTMLCanvasElement | null;
  map: number;
}
export const domainCache = (): DomainCache => ({ canvas: null, map: -1 });

/** Whether the player has seen any of domain `d`'s middle or landmarks. */
export const domainKnown = (d: DomainSpot): boolean => explored(d.x, d.z) || d.sites.some(siteKnown);

const { fill, edge, edgeCells: W } = DOMAIN_INK;
/** RGBA of every cell, the border `edgeCells` wide on the inside. */
export function domainPixels(): Uint8ClampedArray<ArrayBuffer> {
  const px = new Uint8ClampedArray(N * N * 4);
  for (let c = 0; c < px.length / 4; c++) {
    const own = gDomain[c];
    if (!own) continue;
    const rim = [-W, W, -W * N, W * N].some((o) => gDomain[c + o] !== own);
    px.set(DOMAIN[DOMAINS[own - 1].id].colour, c * 4);
    px[c * 4 + 3] = rim ? edge : fill;
  }
  return px;
}
export function drawDomains(ctx: Ctx, cache: DomainCache, side: number, newCanvas: () => HTMLCanvasElement): void {
  if (!DOMAINS.length) return;
  cache.canvas ??= newCanvas();
  if (cache.map !== LAYOUT.mapVer) {
    cache.map = LAYOUT.mapVer;
    cache.canvas.width = cache.canvas.height = N;
    cache.canvas.getContext('2d')?.putImageData(new ImageData(domainPixels(), N, N), 0, 0);
  }
  ctx.drawImage(cache.canvas, 0, 0, side, side);
}
/** Where the name of domain `d` is written: the middle of what it holds. */
function middle(d: DomainSpot): { x: number; z: number } {
  const all = domainRounds(d);
  if (d.whole || !all.length) return d;
  return { x: all.reduce((n, o) => n + o.x, 0) / all.length, z: all.reduce((n, o) => n + o.z, 0) / all.length };
}
export function drawDomainNames(ctx: Ctx, side: number): void {
  ctx.font = DOMAIN_INK.font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = DOMAIN_INK.shade;
  for (const d of DOMAINS) {
    const known = domainKnown(d);
    const text = known ? DOMAIN[d.id].name : t`未知领地`;
    const half = ctx.measureText(text).width / 2 + 3;
    const { x, z } = middle(d);
    const u = Math.min(side - half, Math.max(half, worldToMini(x, N, side / N)));
    const v = worldToMini(z, N, side / N);
    ctx.strokeText(text, u, v);
    ctx.fillStyle = domainWon(d) ? DOMAIN_INK.won : known ? DOMAIN_INK.ink : DOMAIN_INK.dim;
    ctx.fillText(text, u, v);
  }
}
