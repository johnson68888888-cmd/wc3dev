// Textured near appearances in ZGEO type/variant order. Both camp tiers share the spider matriarch.
import { Crowd } from '@wc3dev/figure';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { BufferAttribute, BufferGeometry } from 'three/webgpu';
import bloat from '../assets/models/bloat.glb?url';
import breaker from '../assets/models/breaker.glb?url';
import leader from '../assets/models/camp-leader.glb?url';
import champion from '../assets/models/champion.glb?url';
import elite from '../assets/models/elite.glb?url';
import fatty from '../assets/models/fatty.glb?url';
import fatLow from '../assets/models/fatty.lod?url';
import father from '../assets/models/horde-hero.glb?url';
import ram from '../assets/models/ram.glb?url';
import runner from '../assets/models/runner.glb?url';
import runnerLow from '../assets/models/runner.lod?url';
import spitter from '../assets/models/spitter.glb?url';
import walker from '../assets/models/walker-a.glb?url';
import walkerLow from '../assets/models/walker-a.lod?url';
import coat from '../assets/models/walker-b.glb?url';
import coatLow from '../assets/models/walker-b.lod?url';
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

/** Distant common zombies in Ultra share the loaded GLB's skin, texture, material and vertex buffers. */
export async function distantFigures(crowds: Crowd[][]): Promise<Crowd[][]> {
  const files = [[walkerLow, coatLow], [runnerLow], [fatLow]];
  await MeshoptDecoder.ready;
  return Promise.all(
    files.map((row, t) =>
      Promise.all(
        row.map(async (url, i) => {
          const source = crowds[t][i];
          const data = await (await fetch(url)).arrayBuffer();
          const count = new DataView(data).getUint32(0, true);
          const index = new Uint16Array(count);
          MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer), count, 2, new Uint8Array(data, 4));
          const material = source.mesh.material;
          if (Array.isArray(material)) throw Error('Expected a single crowd material');
          const far = new Crowd(new BufferGeometry(), material, source.max, { shadow: false });
          for (const name of ['position', 'normal', 'uv', 'aPart', 'skinIndex', 'skinWeight'])
            far.geo.setAttribute(name, source.geo.getAttribute(name));
          far.geo.setIndex(new BufferAttribute(index, 1));
          return far;
        }),
      ),
    ),
  );
}
