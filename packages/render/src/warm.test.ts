// warmUp: every object drawn once (shown, unculled), hidden lights kept dark, flags restored even when the draw throws.
import { Group, Mesh, PointLight, type WebGPURenderer } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { gpuIdle, warmUp } from './warm.ts';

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

  it('keeps hidden lights dark: the light set is part of every lit pipeline', () => {
    const t = tree();
    const off = new PointLight();
    const inOff = new PointLight();
    const on = new PointLight();
    off.visible = false;
    t.hidden.add(inOff);
    t.root.add(off, on);
    let lit = '';
    warmUp(t.root, () => {
      lit = [off, inOff, on].map((L) => (L.visible ? '1' : '0')).join('');
    });
    expect(lit).toBe('001');
    expect([off.visible, inOff.visible, on.visible]).toEqual([false, true, true]);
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

describe('gpuIdle', () => {
  it('waits for the WebGPU queue and passes on a backend without one', async () => {
    let done = (): void => {};
    const queue = { onSubmittedWorkDone: () => new Promise<void>((r) => (done = r)) };
    let idle = false;
    const wait = gpuIdle({ backend: { device: { queue } } } as unknown as WebGPURenderer).then(() => (idle = true));
    await Promise.resolve();
    expect(idle).toBe(false);
    done();
    await wait;
    expect(idle).toBe(true);
    await gpuIdle({ backend: {} } as unknown as WebGPURenderer);
  });
});
