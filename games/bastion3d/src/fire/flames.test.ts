// Flames: world positions are cached (no per-frame getWorldPosition walk); lights still go to the nearest lit flames.
import * as THREE from 'three/webgpu';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FLAMES } from '../data/view.ts';

const mocks = vi.hoisted(() => ({ pushed: 0 }));
vi.mock('@wc3dev/render', async (orig) => ({
  ...(await orig<typeof import('@wc3dev/render')>()),
  Flames: class {
    mesh = { isMesh: true };
    push(): void {
      mocks.pushed++;
    }
    end(): void {}
  },
  jet: () => {},
}));
vi.mock('../weather/night-view.ts', () => ({ nightLook: () => 1 }));
vi.mock('../render/render.ts', async () => {
  const T = await import('three/webgpu');
  const { float } = await import('three/tsl');
  return {
    camera: { position: new T.Vector3(3, 5, -2) },
    scene: new T.Scene(),
    stage: { fogLook: { factor: float(0) } },
  };
});
vi.mock('../fx/particles.ts', () => ({ FX: { embers: {} }, R: () => 0.999 }));
vi.mock('../render/uniforms.ts', async () => {
  const { uniform } = await import('three/tsl');
  return { GU: { uTime: uniform(0) } };
});

const { addFlame, removeFlame, stepFlames } = await import('./flames.ts');
const { scene, camera } = await import('../render/render.ts');

const N = 200;
const lightsInScene = (): THREE.PointLight[] =>
  scene.children.filter((o): o is THREE.PointLight => 'isPointLight' in o);
const release = (root: THREE.Object3D): void => {
  root.traverse((o) => {
    o.dispatchEvent({ type: 'dispose' });
  });
};

interface Ref {
  x: number;
  y: number;
  z: number;
  s: number;
  lit: boolean;
}
/** Original algorithm on known world positions: the nearest lit flames (FLAMES.candidates per light, first minimum
 *  among those not taken yet), then nearest first those at least FLAMES.gap m from every one already lit. */
function reference(all: Ref[]): Ref[] {
  const out: Ref[] = [];
  for (const r of nearest(all)) {
    if (out.length < FLAMES.lights && out.every((o) => (o.x - r.x) ** 2 + (o.z - r.z) ** 2 >= FLAMES.gap ** 2))
      out.push(r);
  }
  return out;
}
function nearest(all: Ref[]): Ref[] {
  const taken = new Set<Ref>();
  const out: Ref[] = [];
  for (let k = 0; k < FLAMES.lights * FLAMES.candidates; k++) {
    let best: Ref | null = null;
    let bd = Number.POSITIVE_INFINITY;
    for (const r of all) {
      if (!r.lit || taken.has(r)) continue;
      const d = (r.x - camera.position.x) ** 2 + (r.y - camera.position.y) ** 2 + (r.z - camera.position.z) ** 2;
      if (d < bd) {
        bd = d;
        best = r;
      }
    }
    if (!best) break;
    taken.add(best);
    out.push(best);
  }
  return out;
}

/** Steady-state cost of one stepFlames: getWorldPosition and updateWorldMatrix calls (first frame fills the cache). */
function countCalls(): { gwp: number; uwm: number } {
  stepFlames();
  const gwp = vi.spyOn(THREE.Object3D.prototype, 'getWorldPosition');
  const uwm = vi.spyOn(THREE.Object3D.prototype, 'updateWorldMatrix');
  stepFlames();
  const [g, u] = [gwp.mock.calls.length, uwm.mock.calls.length];
  console.info(`W-068 per frame (N=${N}): getWorldPosition=${g} updateWorldMatrix=${u}`);
  return { gwp: g, uwm: u };
}

const groups: THREE.Group[] = [];
const refs: Ref[] = [];
const specs: { s: number; lit: boolean }[] = [];
function build(): void {
  for (let g = 0; g < 20; g++) {
    const grp = new THREE.Group();
    grp.position.set((g % 5) * 7 - 14, 0.5 * (g % 3), Math.floor(g / 5) * 6 - 9);
    grp.rotation.y = g * 0.3;
    grp.scale.setScalar(1 + (g % 2) * 0.5);
    scene.add(grp);
    groups.push(grp);
    for (let k = 0; k < 10; k++) {
      // k % 5 repeats local offsets inside a group: equal distances from the camera for some flames (ties)
      const lit = (g + k) % 4 !== 0;
      const s = 1 + (k % 2) * 0.25;
      addFlame(grp, (k % 5) - 2, 1 + (k % 3), 0.5, s, lit);
      specs.push({ s, lit });
    }
  }
  scene.updateMatrixWorld(true);
  for (const grp of groups) {
    for (const a of grp.children) {
      const p = new THREE.Vector3().setFromMatrixPosition(a.matrixWorld);
      const { s, lit } = specs[refs.length];
      refs.push({ x: p.x, y: p.y, z: p.z, s, lit });
    }
  }
}

beforeEach(() => {
  mocks.pushed = 0;
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('flames', () => {
  build();
  it('reads world positions without walking the parent chain, per frame', () => {
    expect(refs.length).toBe(N);
    const { gwp, uwm } = countCalls();
    expect(gwp).toBeLessThanOrEqual(N);
    expect(uwm).toBeLessThanOrEqual(N);
    expect(mocks.pushed).toBeGreaterThan(0);
  });

  it('gives the lights to the same nearest lit flames as the original scan, nearest first', () => {
    stepFlames();
    const want = reference(refs);
    const lights = lightsInScene();
    expect(want.length).toBeGreaterThanOrEqual(FLAMES.lights / 2);
    for (const L of lights.slice(want.length)) expect(L.intensity).toBe(0);
    want.forEach((r, k) => {
      const L = lights[k];
      expect(L.position.x).toBeCloseTo(r.x, 9);
      expect(L.position.y).toBeCloseTo(r.y + FLAMES.lightY * r.s, 9);
      expect(L.position.z).toBeCloseTo(r.z, 9);
      expect(L.distance).toBeCloseTo(FLAMES.range * r.s, 9);
      expect(L.intensity).toBeGreaterThan(0);
    });
  });

  it('refreshes a moved building', () => {
    groups[0].position.x += 40;
    for (const r of refs.slice(0, 10)) r.x += 40;
    stepFlames();
    const lights = lightsInScene();
    reference(refs).forEach((r, k) => {
      expect(lights[k].position.x).toBeCloseTo(r.x, 9);
    });
  });

  it('drops flames of a released building: the lights move on to the next ones', () => {
    const at = Math.floor(refs.indexOf(reference(refs)[0]) / 10);
    groups[at].removeFromParent();
    release(groups[at]);
    refs.splice(at * 10, 10);
    stepFlames();
    reference(refs).forEach((r, k) => {
      expect(lightsInScene()[k].position.z).toBeCloseTo(r.z, 9);
    });
  });

  it('drops a flame after removeFlame', () => {
    const f = addFlame(groups[1], 0, 1, 0, 1, true);
    stepFlames();
    const before = mocks.pushed;
    removeFlame(f);
    mocks.pushed = 0;
    stepFlames();
    expect(mocks.pushed).toBe(before - 1);
  });
});
