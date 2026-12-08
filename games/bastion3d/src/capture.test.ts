// Capture tools: filename builder, screenshot download flow, fullscreen toggle.
import { afterEach, expect, test, vi } from 'vitest';
import { screenshot, screenshotName, toggleFullscreen } from './capture.ts';

afterEach(() => vi.unstubAllGlobals());

test('screenshotName carries seed and wave', () => {
  expect(screenshotName(12345, 7)).toBe('bastion3d-12345-7.png');
});

test('screenshot draws one frame then downloads the blob under the given name', async () => {
  const order: string[] = [];
  const link = { href: '', download: '', click: () => order.push('click') };
  vi.stubGlobal('document', { createElement: () => link });
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} });
  const canvas = {
    toBlob: (cb: (b: Blob | null) => void) => {
      order.push('blob');
      cb(new Blob(['x']));
    },
  };
  const ok = await screenshot(canvas as unknown as HTMLCanvasElement, () => order.push('draw'), 'a.png');
  expect(ok).toBe(true);
  expect(order).toEqual(['draw', 'blob', 'click']);
  expect(link.download).toBe('a.png');
});

test('screenshot reports a missing blob', async () => {
  const canvas = { toBlob: (cb: (b: Blob | null) => void) => cb(null) };
  expect(await screenshot(canvas as unknown as HTMLCanvasElement, () => {}, 'a.png')).toBe(false);
});

test('toggleFullscreen enters, then leaves', async () => {
  const calls: string[] = [];
  const doc = {
    fullscreenElement: null as object | null,
    documentElement: { requestFullscreen: async () => void calls.push('enter') },
    exitFullscreen: async () => void calls.push('exit'),
  };
  vi.stubGlobal('document', doc);
  await toggleFullscreen();
  doc.fullscreenElement = {};
  await toggleFullscreen();
  expect(calls).toEqual(['enter', 'exit']);
});
