// The eclipsed god's six shadows: bodies of their own in his shape, each with a burning sword in its hand. They are
// posed by the picture alone from the age of the move; the light model draws them, and they are black.
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { FAR_BODY } from '../caldera/canyon-lod.ts';
import { Puppet, shade } from '../legion/puppet.ts';
import { calamityModel } from './files.ts';
import { type NightDial, nightStone } from './night-stone.ts';
import type { SunFire } from './sun-fire.ts';

export const SHADES = 6;
/** Less than he himself, so that each of the seven can be told from the rest. */
const SHADE_SIZE = 0.98;
/** One of them this frame: second of a clip, `blend` 0..1 of the way from the clip before. */
export interface ShadeStep {
  clip: string;
  t: number;
  blend: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** How much of it is ash 0..1, and how it glows. */
  gone: number;
  hot: number;
}
interface One {
  rig: Puppet;
  hand: T.Object3D;
  gone: NightDial;
  hot: NightDial;
  clip: string;
}
function makeOne(): One {
  const rig = new Puppet(calamityModel('N02'));
  shade(rig.root, false);
  const [gone, hot] = [uniform(0), uniform(0)];
  let skin: T.Material | undefined;
  rig.root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    if (o.name === FAR_BODY) o.visible = true;
    else if (o.layers.isEnabled(0)) o.visible = false;
    if (!(o.material instanceof T.MeshStandardMaterial)) return;
    skin ??= nightStone(o.material, { glow: hot, sun: uniform(1), hot: hot.sub(0.6).max(0).mul(0.05), gone });
    o.material = skin;
  });
  const hand = rig.root.getObjectByName('Blade');
  if (!hand) throw Error('A shadow without a hand');
  rig.root.visible = false;
  rig.root.scale.setScalar(SHADE_SIZE);
  return { rig, hand, gone, hot, clip: '' };
}
export class Shades {
  readonly group = new T.Group();
  private readonly all: One[] = Array.from({ length: SHADES }, makeOne);
  private readonly fire: SunFire;

  constructor(fire: SunFire) {
    this.fire = fire;
    for (const o of this.all) this.group.add(o.rig.root);
  }
  hide(): void {
    for (const o of this.all) o.rig.root.visible = false;
  }
  show(i: number, s: ShadeStep): void {
    const o = this.all[i];
    const { rig } = o;
    if (s.gone >= 1) return;
    if (s.clip !== o.clip) {
      o.clip = s.clip;
      rig.hold();
    }
    rig.root.visible = true;
    rig.pose(s.clip, Math.min(0.9999, s.t / (rig.seconds.get(s.clip) ?? 1)), Math.min(1, s.blend));
    rig.root.position.set(s.x, s.y, s.z);
    rig.root.rotation.y = s.yaw - Math.PI / 2;
    rig.root.updateMatrixWorld(true);
    o.gone.value = s.gone;
    o.hot.value = s.hot;
    if (s.gone < 0.5) this.fire.held(o.hand.matrixWorld, SHADE_SIZE);
  }
}
