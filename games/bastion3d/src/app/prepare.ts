// Readies the 3D world behind the launcher: models, the lobby's map and every shader, in slices that leave the menu
// smooth. A match starts at once when it is done; `rush` finishes the rest at full speed when the player is waiting.
import { compileAhead, gpuIdle, warmUp } from '@wc3dev/render';
import { loadBossGlb } from '../boss/boss-view.ts';
import { loadWyrm } from '../boss/wyrm-glb.ts';
import { LOAD } from '../data/load.ts';
import { loadGlbHeroes } from '../heroes/hero-glb-view.ts';
import { difficulty, mapChoice, rulesChoice } from '../hud/state.ts';
import { modelFiles } from '../render/gltf.ts';
import { warmPortraits } from '../render/portrait-studio.ts';
import { post, renderer, scene } from '../render/render.ts';
import { newGame } from '../sim/game.ts';
import { loadSoldierModels } from '../units/unit-view.ts';
import { worldView } from '../world/world.ts';
import { loadZombieModels } from '../zombies/zombie-view.ts';
import { loadTick } from './engine-bridge.ts';
import { ALLOW_WEBGL, NO_DRAW } from './env.ts';

let waiting = false;
let ready: Promise<void> | null = null;

const drawAll = (): void => {
  warmUp(scene, () => post.renderAll());
  warmPortraits();
};

const shaderStage = (): Promise<void> => loadTick(90, '编译着色器…');
const slices = { ms: () => (waiting ? LOAD.rushMs : LOAD.sliceMs), pause: shaderStage };

async function run(): Promise<void> {
  const models = Promise.all([loadGlbHeroes(), loadWyrm(), loadBossGlb(), loadSoldierModels(), loadZombieModels()]);
  // a match on this map then needs no rebuild; test pages keep the default map
  if (ALLOW_WEBGL) newGame(1);
  else newGame(difficulty.value, 1, mapChoice.value, rulesChoice.value);
  await worldView();
  await models;
  if (NO_DRAW) return;
  await shaderStage();
  await compileAhead(renderer, drawAll, slices);
  drawAll();
  // the models are on the GPU now: the texture workers can stop
  modelFiles.done();
  await gpuIdle(renderer);
}

/** Readies everything a match draws (once; a failed try can be repeated). */
export function prepare(): Promise<void> {
  ready ??= run().catch((err) => {
    ready = null;
    throw err;
  });
  return ready;
}

/** `prepare` without regard for the menu's frame rate: the player waits at the loading screen. */
export function rush(): Promise<void> {
  waiting = true;
  return prepare();
}
