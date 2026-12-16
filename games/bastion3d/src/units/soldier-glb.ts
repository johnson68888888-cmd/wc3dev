// The four soldier appearances; their attached props follow the same GPU pose as the matching shadow.
import { type Crowd, FIG_PIV } from '@wc3dev/figure';
import fire from '../assets/models/firebearer.glb?url';
import guard from '../assets/models/guardsman.glb?url';
import ranger from '../assets/models/ranger-unit.glb?url';
import sniper from '../assets/models/sniper.glb?url';
import type { CrowdKey } from '../data/hero-glb.ts';
import { SOLDIER_LOOK } from '../data/view-units.ts';
import { installFigure } from '../render/figure-glb.ts';
import { guardPose } from './guard-pose.ts';
import { GUARD_RIG } from './guardsman-model.ts';
import { soldierPose } from './soldier-pose.ts';

export async function loadSoldierFigures(crowds: Record<CrowdKey, Crowd>): Promise<void> {
  const look = { piv: FIG_PIV, pose: soldierPose, rim: SOLDIER_LOOK.rim };
  await Promise.all([
    installFigure(crowds.ranger, ranger, look),
    installFigure(crowds.sniper, sniper, look),
    installFigure(crowds.firebearer, fire, look),
    installFigure(crowds.guardsman, guard, { ...look, piv: GUARD_RIG.piv, pose: guardPose }),
  ]);
}
