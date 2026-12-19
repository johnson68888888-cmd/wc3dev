// Bundled Meshopt + KTX2 GLB asset URLs for skinned mocap heroes and summons (hero-glb-view.ts).
import bladeSwordUrl from '../assets/models/blade-sword.glb?url';
import blademasterUrl from '../assets/models/blademaster.glb?url';
import frostKnightUrl from '../assets/models/frost-knight.glb?url';
import frostSwordUrl from '../assets/models/frost-sword.glb?url';
import ghoulUrl from '../assets/models/ghoul.glb?url';
import ironGuardUrl from '../assets/models/iron-guard.glb?url';
import ironHammerUrl from '../assets/models/iron-hammer.glb?url';
import ironShieldUrl from '../assets/models/iron-shield.glb?url';
import rangerUrl from '../assets/models/ranger.glb?url';
import rangerBowUrl from '../assets/models/ranger-bow.glb?url';
import type { GlbHeroKey } from '../data/hero-glb.ts';

export const GLB_HERO_URLS: Readonly<Record<GlbHeroKey, { body: string; props: readonly string[] }>> = {
  hero: { body: rangerUrl, props: [rangerBowUrl] },
  iron: { body: ironGuardUrl, props: [ironHammerUrl, ironShieldUrl] },
  blademaster: { body: blademasterUrl, props: [bladeSwordUrl] },
  lichking: { body: frostKnightUrl, props: [frostSwordUrl] },
  ghoul: { body: ghoulUrl, props: [] },
};
