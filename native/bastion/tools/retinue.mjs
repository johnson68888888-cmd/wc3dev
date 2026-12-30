// Bakes the three who serve the pale widow and what they fight with. tools/doom.mjs and the whole bake run it.
import * as T from 'three';
import { fine, geom, sample } from '../../../experiments/godot-siege/baker.mjs';
import { dressedModel as getModel } from './bind.mjs';
import { clear } from './clearance.mjs';
import { clench } from './clench.mjs';
import { mend } from './mend.mjs';
import { inRow, poised } from './poise.mjs';
import { cloak, hemWeights } from './robes.mjs';
import { skin } from './skins.mjs';
import { swing } from './swings.mjs';

export const SERVANTS = ['R21', 'R22', 'R25'];
const ARMS = { R21: 'R24', R25: 'R26' };
/** After the common four: the blow, the great skill and the way out of the coffin (deeds/doom/retinue.rs). */
const CYCLE = ['Walk', 'Strike', 'Death', 'Idle', 'Blow', 'Feat', 'Emerge'];
const LENGTHS = [20, 20, 20, 20, 32, 44, 24];
const POSES = LENGTHS.reduce((a, b) => a + b);
const OUT = POSES - 24;
/** The scythe grows in his hand as he steps out: when, and how fast. */
const FORGED = [0.42, 0.3];

export async function servant(id, dst) {
  const m = await getModel(`calamity/${id}`);
  mend(m.parts[0]);
  clench(id, m.parts[0]);
  if (id === 'R22') hemWeights(m.parts[0]);
  const blow = m.animations.find((c) => c.name === 'Strike').clone();
  blow.name = 'Blow';
  m.animations.push(blow);
  m.owner = id;
  const show = poised(m, inRow(CYCLE, LENGTHS), (cb, bare) =>
    sample(m, CYCLE, LENGTHS, bare ? cb : clear(id, m, cloak(id, m, cb))),
  );
  swing(m, id, m.parts[0], Uint32Array.from(m.parts[0].geometry.index.array), POSES, (cb) => show(cb));
  if (geom[id].rows * POSES > 16384) throw Error(`Oversize actor atlas ${id}`);
  geom[id].loose = true;
  skin(`calamity/${id}`, id, dst);
  const arm = ARMS[id];
  if (!arm) return;
  const held = (await getModel(`calamity/${arm}`)).parts[0];
  mend(held);
  const socket = m.scene.getObjectByName('Held');
  const [p, q, size, world] = [new T.Vector3(), new T.Quaternion(), new T.Vector3(), new T.Matrix4()];
  const { duration } = m.animations.find((c) => c.name === 'Emerge');
  const grown = (i) => {
    if (id !== 'R25' || i < OUT) return 1;
    const t = (duration * (i - OUT)) / (POSES - OUT - 1);
    return Math.min(1, Math.max(0.02, (t - FORGED[0]) / FORGED[1]));
  };
  swing(m, arm, held, fine(held, 7000), POSES, (cb) =>
    show((i) => {
      socket.matrixWorld.decompose(p, q, size);
      cb(i, world.compose(p, q, size.setScalar(grown(i))).multiply(held.matrixWorld));
    }),
  );
  geom[arm].loose = true;
  skin(`calamity/${arm}`, arm, dst);
}
