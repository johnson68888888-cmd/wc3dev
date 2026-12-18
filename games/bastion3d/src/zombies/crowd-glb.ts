// Textured near appearances in ZGEO type/variant order. Both camp tiers share the spider matriarch.
import type { Crowd } from '@wc3dev/figure';
import bloat from '../assets/models/bloat.glb?url';
import breaker from '../assets/models/breaker.glb?url';
import leader from '../assets/models/camp-leader.glb?url';
import champion from '../assets/models/champion.glb?url';
import elite from '../assets/models/elite.glb?url';
import fatty from '../assets/models/fatty.glb?url';
import father from '../assets/models/horde-hero.glb?url';
import ram from '../assets/models/ram.glb?url';
import runner from '../assets/models/runner.glb?url';
import spitter from '../assets/models/spitter.glb?url';
import walker from '../assets/models/walker-a.glb?url';
import coat from '../assets/models/walker-b.glb?url';
import witch from '../assets/models/witch.glb?url';
import { CROWD_LOOKS } from '../data/crowd-variants.ts';
import { Z_TRACK_ID } from '../data/motion/tracks.ts';
import { ZT } from '../data/zombies.ts';
import { installFigure } from '../render/figure-glb.ts';

const models = { walker, coat, leader, bloat, ram, runner, elite, fat: fatty, champion, spitter, breaker, witch };
const rims = [
  [0.06, 0.1, 0.045],
  [0.1, 0.065, 0.04],
  [0.06, 0.11, 0.04],
] as const;
export async function loadCrowdModels(crowds: Crowd[][], winged: Crowd): Promise<void> {
  await Promise.all([
    installFigure(winged, 'father', father, { rate: 1, rim: rims[2], relief: true, zombie: true }),
    ...CROWD_LOOKS.flatMap((row, t) =>
      row.map((key, i) => {
        return installFigure(crowds[t][i], key, models[key], {
          rate: ZT[t].atk,
          rim: rims[t],
          spider: Z_TRACK_ID[t][i] === 8,
          relief: Z_TRACK_ID[t][i] >= 6,
          zombie: true,
        });
      }),
    ),
  ]);
}
