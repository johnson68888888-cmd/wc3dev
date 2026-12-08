// cutMat / cutModel: masked copies shared per (material, side), the shell merges all parts into one.
import {
  BoxGeometry,
  MeshBasicMaterial,
  MeshBasicNodeMaterial,
  MeshPhysicalNodeMaterial,
  MeshStandardNodeMaterial,
} from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { cutMat, cutModel } from './cut-model.ts';

describe('cutMat', () => {
  it('masks a copy, one per material and side, leaving the source unmasked', () => {
    const wood = new MeshStandardNodeMaterial();
    const below = cutMat(wood, 'cut', 'below');
    expect(below).not.toBe(wood);
    expect(below).toBeInstanceOf(MeshStandardNodeMaterial);
    expect(below.maskNode).not.toBeNull();
    expect(wood.maskNode).toBeNull();
    expect(cutMat(wood, 'cut', 'below')).toBe(below);
    expect(cutMat(wood, 'cut', 'above')).not.toBe(below);
  });

  it('copies a physical material without three warnings, leaving its accessors in place', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const skin = new MeshPhysicalNodeMaterial({ iridescenceThicknessMinimum: 50 });
    const below = cutMat(skin, 'cut', 'below');
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
    expect(below).toBeInstanceOf(MeshPhysicalNodeMaterial);
    expect((below as MeshPhysicalNodeMaterial).iridescenceThicknessMinimum).toBe(50);
    expect(Object.hasOwn(skin, 'iridescenceThicknessRange')).toBe(false);
  });

  it('rejects materials it cannot mask', () => {
    expect(() => cutMat(new MeshBasicMaterial(), 'cut', 'below')).toThrow(/node material/);
    const masked = cutMat(new MeshBasicNodeMaterial(), 'cut', 'below');
    expect(() => cutMat(masked, 'cut', 'above')).toThrow(/masked/);
  });
});

describe('cutModel', () => {
  it('keeps each part below the cut and adds one merged shell above it', () => {
    const [a, b] = [new BoxGeometry(), new BoxGeometry(1, 2, 1, 2)];
    const [wood, stone, shell] = [
      new MeshStandardNodeMaterial(),
      new MeshStandardNodeMaterial(),
      new MeshBasicNodeMaterial(),
    ];
    const parts = cutModel(
      [
        { geo: a, mat: wood },
        { geo: b, mat: stone },
      ],
      shell,
      'cut',
    );
    expect(parts.map((p) => p.mat)).toEqual([
      cutMat(wood, 'cut', 'below'),
      cutMat(stone, 'cut', 'below'),
      cutMat(shell, 'cut', 'above'),
    ]);
    expect(parts.slice(0, 2).map((p) => p.geo)).toEqual([a, b]);
    const merged = parts[2]?.geo;
    expect(Object.keys(merged?.attributes ?? {}).sort()).toEqual(['normal', 'position']);
    const n = (g: BoxGeometry): number => g.getAttribute('position').count;
    expect(merged?.getAttribute('position').count).toBe(n(a) + n(b));
  });
});
