// Presentation of hits on zombies and dodges: blood, sound and combat text (only where the player sees it).

import { PREFS } from '../app/prefs.ts';
import { FLOAT_TEXT } from '../data/float-text.ts';
import { inView } from '../render/in-view.ts';
import { E, hitTarget, hitType } from '../sim/events.ts';
import { inSight } from '../world/vision.ts';
import { floatText } from './float-text.ts';
import { floatDamageText } from './float-text-logic.ts';
import { type OnEvent, play } from './fx-play.ts';
import { hitFx } from './present-logic.ts';

/** Combat text at (x, z) would be seen: in the view and not under the fog. */
const textSeen = (x: number, z: number): boolean => inView(x, z, FLOAT_TEXT.seenR) && inSight(x, z);

/** E.zombieHit / zombieCrit (id = hitId) and E.evaded; merged into present.ts's table. */
export const HIT_ON: readonly [number, OnEvent][] = [
  [
    E.zombieHit,
    (x, y, z, v, id) => {
      const type = hitType(id);
      play(hitFx(v, type, false), x, y, z);
      if (PREFS.dmgText && textSeen(x, z)) floatText(x, y, z, floatDamageText(v, 'hit'), 'hit', v, type, hitTarget(id));
    },
  ],
  [
    E.zombieCrit,
    (x, y, z, v, id) => {
      const type = hitType(id);
      play(hitFx(v, type, true), x, y, z);
      if (PREFS.critText && textSeen(x, z))
        floatText(x, y, z, floatDamageText(v, 'crit'), 'crit', v, type, hitTarget(id));
    },
  ],
  [E.hordeFed, (x, y, z, v) => PREFS.dmgText && textSeen(x, z) && floatText(x, y, z, `尸能 +${v}`, 'miss')],
  [E.evaded, (x, y, z) => PREFS.dmgText && textSeen(x, z) && floatText(x, y, z, '闪避', 'miss')],
];
