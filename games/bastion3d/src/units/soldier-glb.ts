// The soldier appearances; their attached props follow the same GPU pose as the matching shadow.
import type { Crowd } from '@wc3dev/figure';
import fire from '../assets/models/firebearer.glb?url';
import guard from '../assets/models/guardsman.glb?url';
import mortar from '../assets/models/mortar.glb?url';
import priest from '../assets/models/priest.glb?url';
import ranger from '../assets/models/ranger-unit.glb?url';
import sniper from '../assets/models/sniper.glb?url';
import type { CrowdKey } from '../data/hero-glb.ts';
import { SOLDIER_LOOK } from '../data/view-units.ts';
import { installFigure } from '../render/figure-glb.ts';

export async function loadSoldierFigures(crowds: Record<CrowdKey, Crowd>): Promise<void> {
  const look = { rim: SOLDIER_LOOK.rim };
  await Promise.all([
    installFigure(crowds.mortar, 'mortar', mortar, look),
    installFigure(crowds.priest, 'priest', priest, look),
    installFigure(crowds.ranger, 'ranger', ranger, look),
    installFigure(crowds.sniper, 'sniper', sniper, look),
    installFigure(crowds.firebearer, 'firebearer', fire, look),
    installFigure(crowds.guardsman, 'guardsman', guard, look),
  ]);
}
