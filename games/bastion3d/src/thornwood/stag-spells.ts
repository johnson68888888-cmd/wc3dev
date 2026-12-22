// What the crowned stag's three casts do to the ground. It follows from where and when each was cast, so it goes on by
// itself: the thorns still wither when he has walked on, casts the next skill or lies dead.
import type * as T from 'three/webgpu';
import { STAG_CAST } from '../data/thornwood-skills.ts';
import type { CastMark } from './stag-state.ts';
import { ThornBloom } from './woodland-bloom.ts';
import type { Moment, WoodlandFx } from './woodland-fx.ts';
import { HornRush } from './woodland-rush.ts';
import { ThornTide } from './woodland-tide.ts';

export class StagSpells {
  private readonly tide = new ThornTide();
  private readonly bloom: ThornBloom;
  private readonly rush: HornRush;

  /** `tips` are the points of his antlers, the two that lead his charge first. */
  constructor(tips: readonly T.Object3D[], heart: T.Object3D) {
    this.bloom = new ThornBloom(heart);
    this.rush = new HornRush(tips);
  }

  draw(fx: WoodlandFx, m: Moment, marks: readonly CastMark[]): void {
    this.tide.draw(fx, m, marks[STAG_CAST.tide]);
    this.bloom.draw(fx, m, marks[STAG_CAST.bloom]);
    this.rush.draw(fx, m, marks[STAG_CAST.rush]);
  }
}
