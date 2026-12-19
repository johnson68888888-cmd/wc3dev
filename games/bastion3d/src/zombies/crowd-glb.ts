// Textured appearances in CROWD_LOOKS type/variant order, each with a coarse distant twin and shadow caster.
// Both camp tiers share the spider matriarch.
import type { Crowd } from '@wc3dev/figure';
import bloat from '../assets/models/bloat.glb?url';
import bloatLow from '../assets/models/bloat.lod?url';
import breaker from '../assets/models/breaker.glb?url';
import breakerLow from '../assets/models/breaker.lod?url';
import leader from '../assets/models/camp-leader.glb?url';
import leaderLow from '../assets/models/camp-leader.lod?url';
import champion from '../assets/models/champion.glb?url';
import championLow from '../assets/models/champion.lod?url';
import elite from '../assets/models/elite.glb?url';
import eliteLow from '../assets/models/elite.lod?url';
import fatty from '../assets/models/fatty.glb?url';
import fatLow from '../assets/models/fatty.lod?url';
import father from '../assets/models/horde-hero.glb?url';
import ram from '../assets/models/ram.glb?url';
import ramLow from '../assets/models/ram.lod?url';
import runner from '../assets/models/runner.glb?url';
import runnerLow from '../assets/models/runner.lod?url';
import spitter from '../assets/models/spitter.glb?url';
import spitterLow from '../assets/models/spitter.lod?url';
import walker from '../assets/models/walker-a.glb?url';
import walkerLow from '../assets/models/walker-a.lod?url';
import coat from '../assets/models/walker-b.glb?url';
import coatLow from '../assets/models/walker-b.lod?url';
import witch from '../assets/models/witch.glb?url';
import witchLow from '../assets/models/witch.lod?url';
import { CROWD_LOOKS } from '../data/crowd-variants.ts';
import { Z_TRACK_ID } from '../data/motion/tracks.ts';
import { ZT } from '../data/zombies.ts';
import { installFigure } from '../render/figure-glb.ts';
import { distantCrowd, loadLod } from '../render/figure-lod.ts';

const models = { walker, coat, leader, bloat, ram, runner, elite, fat: fatty, champion, spitter, breaker, witch };
const coarse = {
  walker: walkerLow,
  coat: coatLow,
  leader: leaderLow,
  bloat: bloatLow,
  ram: ramLow,
  runner: runnerLow,
  elite: eliteLow,
  fat: fatLow,
  champion: championLow,
  spitter: spitterLow,
  breaker: breakerLow,
  witch: witchLow,
};
const rims = [
  [0.06, 0.1, 0.045],
  [0.1, 0.065, 0.04],
  [0.06, 0.11, 0.04],
] as const;
/** Installs every near look and returns their distant twins. The lone Father casts its own full shadow. */
export async function loadCrowdModels(crowds: Crowd[][], winged: Crowd): Promise<Crowd[][]> {
  const fatherReady = installFigure(winged, 'father', father, { rate: 1, rim: rims[2], relief: true, zombie: true });
  const distant = await Promise.all(
    CROWD_LOOKS.map((row, t) =>
      Promise.all(
        row.map(async (key, i) => {
          const [index] = await Promise.all([
            loadLod(coarse[key]),
            installFigure(crowds[t][i], key, models[key], {
              rate: ZT[t].atk,
              rim: rims[t],
              spider: Z_TRACK_ID[t][i] === 8,
              relief: Z_TRACK_ID[t][i] >= 6,
              zombie: true,
            }),
          ]);
          crowds[t][i].shadowFrom(index);
          return distantCrowd(crowds[t][i], index);
        }),
      ),
    ),
  );
  await fatherReady;
  winged.mesh.castShadow = true;
  return distant;
}
