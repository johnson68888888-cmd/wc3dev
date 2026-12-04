// warmUp: every object drawn once (shown, unculled), flags restored afterwards even when the draw throws.
import { Group, Mesh } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { warmUp } from './warm.ts';

function tree(): { root: Group; shown: Mesh; hidden: Mesh; inHidden: Mesh; free: Mesh } {
  const root = new Group();
  const shown = new Mesh();
  const hidden = new Mesh();
  const inHidden = new Mesh();
  const free = new Mesh();
  hidden.visible = false;
  free.frustumCulled = false;
  hidden.add(inHidden);
  root.add(shown, hidden, free);
  return { root, shown, hidden, inHidden, free };
}

describe('warmUp', () => {
  it('shows and unculls everything during the draw', () => {
    const t = tree();
    let seen = '';
    const n = warmUp(t.root, () => {
      t.root.traverse((o) => {
        seen += o.visible && !o.frustumCulled ? '1' : '0';
      });
    });
    expect(n).toBe(1);
    expect(seen).toBe('11111');
  });

  it('restores visibility and culling', () => {
    const t = tree();
    warmUp(t.root, () => {});
    expect([t.shown.visible, t.hidden.visible, t.inHidden.visible]).toEqual([true, false, true]);
    expect([t.shown.frustumCulled, t.inHidden.frustumCulled, t.free.frustumCulled]).toEqual([true, true, false]);
  });

  it('restores when the draw throws', () => {
    const t = tree();
    expect(() =>
      warmUp(t.root, () => {
        throw new Error('lost');
      }),
    ).toThrow('lost');
    expect(t.hidden.visible).toBe(false);
    expect(t.shown.frustumCulled).toBe(true);
  });
});
