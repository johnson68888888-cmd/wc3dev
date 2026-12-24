// What the master's own magic is made of: her cards and their chains, the pages of the field, the castle, the dead
// star, the carved seal, the beast, and the edges that fly. All of it is asked for frame by frame.
import * as T from 'three/webgpu';
import { BeastBody } from './beast-body.ts';
import { Castle } from './castle.ts';
import { crescents, shafts } from './cuts.ts';
import { DeadStar } from './dead-star.ts';
import { chainOf, deckOf } from './deck.ts';
import { Leaves } from './leaves.ts';
import { Carving, hoops, sigils } from './seal.ts';

export class Grand {
  readonly group = new T.Group();
  readonly deck = deckOf(64);
  readonly chains = chainOf(260);
  readonly leaves = new Leaves(14);
  readonly castle = new Castle();
  readonly star = new DeadStar();
  readonly carving = new Carving();
  readonly sigils = sigils(3);
  readonly hoops = hoops(8);
  readonly cuts = crescents(20);
  readonly shafts = shafts(40);
  // each is seen once while the shaders are built, and from the first frame on only when asked for
  /** The one that is called, and the whole one of the five cards. */
  readonly called = new BeastBody();
  readonly whole = new BeastBody();

  constructor() {
    for (const p of [this.deck, this.chains, this.leaves, this.castle, this.carving]) this.group.add(p.mesh);
    for (const p of [this.sigils, this.hoops, this.cuts, this.shafts]) this.group.add(p.mesh);
    this.group.add(this.star.group, this.called.root, this.whole.root);
  }
  end(): void {
    const { deck, chains, leaves, castle, star, carving, called, whole } = this;
    for (const p of [deck, chains, leaves, castle, star, carving, called, whole]) p.end();
    for (const p of [this.sigils, this.hoops, this.cuts, this.shafts]) p.end();
  }
}
