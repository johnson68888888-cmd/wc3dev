// Tooltip placement stays inside the viewport at all four edges, flipping above / below and left / right.
import { expect, test } from 'vitest';
import { HUD } from '../data/view.ts';
import { type Box, placeAtBox, placeAtPoint, type Size, type TipPos } from './tooltip-place.ts';

const view: Size = { w: 1280, h: 720 };
const size: Size = { w: 260, h: 120 };
const g = HUD.tipGap;
const box = (left: number, top: number, w = 60, h = 40): Box => ({ left, top, right: left + w, bottom: top + h });

function inside(p: TipPos): void {
  expect(p.x).toBeGreaterThanOrEqual(g);
  expect(p.y).toBeGreaterThanOrEqual(g);
  expect(p.x + size.w).toBeLessThanOrEqual(view.w - g);
  expect(p.y + size.h).toBeLessThanOrEqual(view.h - g);
}

test('an element tip sits above its element when there is room', () => {
  const a = box(400, 500);
  const p = placeAtBox(a, size, view, g);
  inside(p);
  expect(p.y + size.h).toBe(a.top - g);
  expect(p.x).toBe(a.left);
});

test('element tips stay inside at all four edges', () => {
  const top = placeAtBox(box(400, 0), size, view, g);
  inside(top);
  expect(top.y).toBe(box(400, 0).bottom + g); // flipped below
  const bottom = placeAtBox(box(400, view.h - 40), size, view, g);
  inside(bottom);
  expect(bottom.y + size.h).toBe(view.h - 40 - g); // stays above
  inside(placeAtBox(box(-30, 300), size, view, g));
  const right = placeAtBox(box(view.w - 20, 300), size, view, g);
  inside(right);
  expect(right.x + size.w).toBe(view.w - g);
});

test('pointer tips sit below-right of the pointer and flip at the right and bottom edges', () => {
  const o = HUD.tipCursor;
  const mid = placeAtPoint(300, 200, size, view, o, g);
  inside(mid);
  expect(mid).toEqual({ x: 300 + o, y: 200 + o });
  const br = placeAtPoint(view.w - 5, view.h - 5, size, view, o, g);
  inside(br);
  expect(br).toEqual({ x: view.w - 5 - o - size.w, y: view.h - 5 - o - size.h });
  inside(placeAtPoint(0, 0, size, view, o, g));
  inside(placeAtPoint(view.w / 2, 0, size, view, o, g));
  inside(placeAtPoint(0, view.h, size, view, o, g));
});

test('a box larger than a tiny viewport sticks to the top-left edge', () => {
  const tiny: Size = { w: 200, h: 100 };
  expect(placeAtBox(box(150, 50), size, tiny, g)).toEqual({ x: g, y: g });
  expect(placeAtPoint(150, 50, size, tiny, HUD.tipCursor, g)).toEqual({ x: g, y: g });
});
