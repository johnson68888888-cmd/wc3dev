// Textured near appearances in ZGEO type/variant order. Both camp tiers share the spider matriarch.
import { type Crowd, FIG_PIV } from '@wc3dev/figure';
import { uniform } from 'three/tsl';
import bloat from '../assets/models/bloat.glb?url';
import leader from '../assets/models/camp-leader.glb?url';
import champion from '../assets/models/champion.glb?url';
import elite from '../assets/models/elite.glb?url';
import fatty from '../assets/models/fatty.glb?url';
import ram from '../assets/models/ram.glb?url';
import runner from '../assets/models/runner.glb?url';
import walker from '../assets/models/walker-a.glb?url';
import coat from '../assets/models/walker-b.glb?url';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { installFigure } from '../render/figure-glb.ts';
import { FPIV } from './fatty-model.ts';
import { zombiePose } from './zombie-pose.ts';

const models = [
  [walker, coat, leader, bloat, ram],
  [runner, elite],
  [fatty, leader, champion],
];
const rims = [
  [0.06, 0.1, 0.045],
  [0.1, 0.065, 0.04],
  [0.06, 0.11, 0.04],
] as const;
export async function loadCrowdModels(crowds: Crowd[][]): Promise<void> {
  await Promise.all(
    models.flatMap((row, t) =>
      row.map((url, i) => {
        const run = uniform(t === ZTYPE.runner ? 1 : 0);
        const atk = uniform(ZT[t].atk);
        return installFigure(crowds[t][i], url, {
          piv: t === ZTYPE.fat || url === leader ? FPIV : FIG_PIV,
          pose: (a, m) => zombiePose(a, m, run, atk),
          rim: rims[t],
          zombie: true,
        });
      }),
    ),
  );
}
