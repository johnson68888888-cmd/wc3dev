// Camera bookmarks F5–F8: pure store (save / recall) and the key -> slot mapping.
import { beforeEach, expect, test } from 'vitest';
import { BINDING_DEFAULTS } from '../data/bindings.ts';
import { type CamPose, camMarkRecall, camMarkSave, camMarks, camMarksClear } from './camera-bookmarks.ts';

beforeEach(camMarksClear);

test('a camera bookmark restores the saved target, zoom and yaw; an empty one changes nothing', () => {
  const cam: CamPose = { tx: 10, tz: -20, tdist: 40, tyaw: 1.5 };
  camMarkSave(1, cam);
  Object.assign(cam, { tx: 0, tz: 0, tdist: 90, tyaw: 0 });
  expect(camMarkRecall(1, cam)).toBe(true);
  expect(cam).toEqual({ tx: 10, tz: -20, tdist: 40, tyaw: 1.5 });
  Object.assign(cam, { tx: 5 });
  expect(camMarkRecall(2, cam)).toBe(false);
  expect(cam.tx).toBe(5);
  expect(camMarks).toHaveLength(BINDING_DEFAULTS.camRecall.length);
  camMarkSave(9, cam);
  expect(camMarks.filter(Boolean)).toHaveLength(1);
});

test('F5–F8 are the four slots in order', () => {
  expect(BINDING_DEFAULTS.camRecall).toEqual(['key:F5', 'key:F6', 'key:F7', 'key:F8']);
});
