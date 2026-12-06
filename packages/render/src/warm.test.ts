// warmUp: compile then draw with every object shown and unculled, hidden lights dark, flags restored even on a throw.
import { Group, Mesh, PointLight } from 'three/webgpu';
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
  it('shows and unculls everything during the compile and the draw, compiling first', async () => {
    const t = tree();
    let seen = '';
    const look = (tag: string) => () => {
      seen += tag;
      t.root.traverse((o) => {
        seen += o.visible && !o.frustumCulled ? '1' : '0';
      });
    };
    const n = await warmUp(t.root, { compile: async () => look('c')(), render: look('r') });
    expect(n).toBe(1);
    expect(seen).toBe('c11111r11111');
  });

  it('restores visibility and culling', async () => {
    const t = tree();
    await warmUp(t.root, { render: () => {} });
    expect([t.shown.visible, t.hidden.visible, t.inHidden.visible]).toEqual([true, false, true]);
    expect([t.shown.frustumCulled, t.inHidden.frustumCulled, t.free.frustumCulled]).toEqual([true, true, false]);
  });

  it('keeps hidden lights dark: the light set is part of every lit pipeline', async () => {
    const t = tree();
    const off = new PointLight();
    const inOff = new PointLight();
    const on = new PointLight();
    off.visible = false;
    t.hidden.add(inOff);
    t.root.add(off, on);
    let lit = '';
    await warmUp(t.root, {
      render: () => {
        lit = [off, inOff, on].map((L) => (L.visible ? '1' : '0')).join('');
      },
    });
    expect(lit).toBe('001');
    expect([off.visible, inOff.visible, on.visible]).toEqual([false, true, true]);
  });

  it('restores when the compile rejects', async () => {
    const t = tree();
    const compile = () => Promise.reject(new Error('lost'));
    await expect(warmUp(t.root, { compile, render: () => {} })).rejects.toThrow('lost');
    expect(t.hidden.visible).toBe(false);
    expect(t.shown.frustumCulled).toBe(true);
  });
});
