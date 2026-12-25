// Runs only in the model-lab build: opens the page the address names. Keep previews in the normal match renderer.
import { PREFS } from '../app/prefs.ts';
import { setGfx } from '../render/render.ts';
import { openArcane } from './arcane/arcane-lab.ts';
import { openCalamity } from './calamity/calamity-lab.ts';
import { openCamp } from './drill-lab.ts';
import { readAhead } from './lab-files.ts';
import { buildRest } from './lab-picture.ts';
import { visitLab } from './lab-visit.ts';
import { openSky } from './sky/sky-lab.ts';
import { openTide } from './tide/tide-lab.ts';

// the woods' own effects read their models as soon as the module is there
const models = async (page: 'canyon' | 'thornwood' | 'wild') => (await import('./model-pages.ts')).openModels(page);
export async function openLab(): Promise<(dt: number) => void> {
  PREFS.hints = false;
  PREFS.gearGlow = true;
  PREFS.lootMin = 0;
  setGfx('ultra');
  const step = await visitLab({
    human: () => openCamp('human'),
    legion: () => openCamp('legion'),
    calamity: openCalamity,
    canyon: () => models('canyon'),
    thornwood: () => models('thornwood'),
    tide: openTide,
    sky: openSky,
    arcane: openArcane,
    wild: () => models('wild'),
  });
  void buildRest().then(readAhead);
  return step;
}
