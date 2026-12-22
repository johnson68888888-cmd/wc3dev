// V2, the leviathan: a throat that opens on its own hinge, a spine that beats up and down, one pair of flippers.
import { beast, beastAct } from './beast.mjs';

const ROWS = {
  Body: [null, [0.14, -0.04, 0], 0.13, [0.27, -0.03, 0]],
  Head: ['Body', [0.26, 0.0, 0], 0.09, [0.44, 0.07, 0]],
  Jaw: ['Head', [0.31, -0.085, 0], 0.055, [0.43, -0.145, 0]],
  Tail1: ['Body', [0.02, -0.04, 0], 0.12],
  Tail2: ['Tail1', [-0.1, -0.035, 0], 0.1],
  Tail3: ['Tail2', [-0.21, -0.012, 0], 0.075],
  Tail4: ['Tail3', [-0.31, 0.025, 0], 0.05],
  Tail5: ['Tail4', [-0.4, 0.075, 0], 0.035, [-0.45, 0.12, 0]],
  FlukeR: ['Tail5', [-0.45, 0.125, 0.012], 0.03, [-0.475, 0.17, 0.13]],
  FlukeL: ['Tail5', [-0.45, 0.125, -0.012], 0.03, [-0.475, 0.17, -0.13]],
  FinR1: ['Body', [0.29, -0.045, 0.1], 0.035],
  FinR2: ['FinR1', [0.3, -0.105, 0.17], 0.04, [0.28, -0.18, 0.28]],
  FinL1: ['Body', [0.29, -0.045, -0.1], 0.035],
  FinL2: ['FinL1', [0.3, -0.105, -0.17], 0.04, [0.28, -0.18, -0.28]],
};
export const whaleBody = {
  id: 'V2',
  height: 6.9,
  build: beast(ROWS, { soft: 14 }),
  act: beastAct(),
  /** Everything in it lies clear of the ground by the effect that carries it. */
  chains: () => [],
};
