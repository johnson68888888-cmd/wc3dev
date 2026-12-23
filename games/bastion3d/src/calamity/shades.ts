// The eclipsed god's six shadows: black flame in his shape with a burning sword in its hand, each there only while it
// strikes. They are posed by the picture alone from the age of the move.
import * as T from 'three/webgpu';
import { FAR_BODY } from '../caldera/canyon-lod.ts';
import { Puppet, shade } from '../legion/puppet.ts';
import { calamityModel } from './files.ts';
import { type ShadeDials, shadeInk } from './shade-ink.ts';
import type { SunFire } from './sun-fire.ts';

export const SHADES = 6;
const SHADE_SIZE = 1.15;
/** One of them this frame: second of a clip, where it is and which way it flies. */
export interface ShadeStep {
  clip: string;
  t: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** How much of it is gone 0..1, metres it is dragged out behind, and how it glows. */
  gone: number;
  smear: number;
  hot: number;
}
interface One {
  rig: Puppet;
  hand: T.Object3D;
  dials: ShadeDials;
  clip: string;
}
function makeOne(): One {
  const rig = new Puppet(calamityModel('N02'));
  shade(rig.root, false);
  const { ink, dials } = shadeInk();
  rig.root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    if (o.name === FAR_BODY) o.visible = true;
    else if (o.layers.isEnabled(0)) o.visible = false;
    o.material = ink;
    o.castShadow = false;
    // it reaches further than its body does
    o.frustumCulled = false;
  });
  const hand = rig.root.getObjectByName('Blade');
  if (!hand) throw Error('A shadow without a hand');
  rig.root.visible = false;
  rig.root.scale.setScalar(SHADE_SIZE);
  return { rig, hand, dials, clip: '' };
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
    const { rig, dials } = o;
    if (s.gone >= 1) return;
    if (s.clip !== o.clip) {
      o.clip = s.clip;
      rig.hold();
    }
    rig.root.visible = true;
    rig.pose(s.clip, Math.min(0.9999, s.t / (rig.seconds.get(s.clip) ?? 1)), 1);
    rig.root.position.set(s.x, s.y, s.z);
    rig.root.rotation.y = s.yaw - Math.PI / 2;
    rig.root.updateMatrixWorld(true);
    dials.gone.value = s.gone;
    dials.smear.value = s.smear;
    dials.hot.value = s.hot;
    dials.way.value.set(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    if (s.gone < 0.6 && s.smear < 15) this.fire.held(o.hand.matrixWorld, SHADE_SIZE);
  }
}
