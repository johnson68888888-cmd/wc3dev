// The crowned stag's heart: its beat, the glow round it and in his eyes, and the red veins of his own surface map that
// light up with it.
import { max, smoothstep, texture, uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { STRIKE_PHASE } from '../data/canyon-lab.ts';
import { softDisc } from '../fx/soft-disc.ts';

let soft: T.CanvasTexture | undefined;
/** An additive glow `width` of the actor's height wide on socket `name`; the call sets its strength. */
export function halo(root: T.Object3D, name: string, color: number, width: number) {
  const mount = root.getObjectByName(name);
  if (!mount) throw Error(`Missing light socket ${name}`);
  soft ??= softDisc();
  const glow = new T.Sprite(
    new T.SpriteMaterial({ map: soft, color, depthWrite: false, blending: T.AdditiveBlending }),
  );
  mount.add(glow);
  const axes = new T.Vector3();
  mount.getWorldScale(axes);
  const size = (root.scale.x * width) / Math.max(0.00001, axes.x);
  return (gain: number) => {
    glow.visible = gain > 0.01;
    glow.material.opacity = Math.min(1, gain);
    glow.scale.setScalar(size * (0.77 + 0.29 * gain));
  };
}
export const swell = (x: number, center: number, width: number): number => Math.exp(-(((x - center) / width) ** 2));

/** The resting heart: beats a second, and where in each the first stroke peaks. */
export const PULSE = { rate: 0.87, peak: 0.26 } as const;

/** The crowned stag's heart: a double beat at rest, quickening through the windup and peaking on the blow. */
export function heartbeat(time: number, phase: number): number {
  const t = (time * PULSE.rate) % 1;
  return (
    0.48 +
    0.35 * swell(t, PULSE.peak, 0.061) +
    0.21 * swell(t, 0.45, 0.055) +
    0.86 * swell(phase, 0.36, 0.122) +
    1.54 * swell(phase, STRIKE_PHASE, 0.041)
  );
}

export class StagHeart {
  private readonly light = uniform(1);
  private readonly glow: ReturnType<typeof halo>;
  private readonly eyes: readonly ReturnType<typeof halo>[];

  constructor(root: T.Object3D) {
    root.traverse((o) => {
      if (!(o instanceof T.Mesh) || !(o.material instanceof T.MeshStandardMaterial) || !o.material.map) return;
      const m = new T.MeshStandardNodeMaterial();
      m.copy(o.material);
      const c = texture(o.material.map).rgb;
      m.emissiveNode = c.mul(smoothstep(0.2, 0.41, c.r.sub(max(c.g, c.b).mul(1.6)))).mul(this.light);
      o.material = m;
    });
    this.glow = halo(root, 'HeartCore', 0xff2814, 0.115);
    this.eyes = ['Redspark_L', 'Redspark_R'].map((name) => halo(root, name, 0xff250e, 0.034));
  }

  /** `life` 1 while he lives; it runs to 0 as the heart stops. */
  update(time: number, phase: number, life = 1): void {
    this.light.value = (1.42 + 0.22 * Math.sin(time * 2.65) + 0.9 * swell(phase, STRIKE_PHASE, 0.057)) * life;
    const k = heartbeat(time, phase) * life;
    this.glow(k);
    for (const eye of this.eyes) eye(k * 0.62);
  }
}
