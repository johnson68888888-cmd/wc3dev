// Readies the 3D world behind the launcher: models, the lobby's map and every shader, in slices that leave the menu
// smooth. A match starts at once when it is done; `rush` finishes the rest at full speed when the player is waiting.
import { compileLate, gpuIdle } from '@wc3dev/render';
import { loadBossGlb } from '../boss/boss-view.ts';
import { loadWyrm } from '../boss/wyrm-glb.ts';
import { buildingMeshes } from '../buildings/building-view.ts';
import { loadField } from '../caldera/field-view.ts';
import { loadGuardians, needsGuardians } from '../caldera/view.ts';
import { LOAD } from '../data/load.ts';
import { loadGlbHeroes } from '../heroes/hero-glb-view.ts';
import { difficulty, mapChoice, rulesChoice } from '../hud/state.ts';
import { baked } from '../render/bake.ts';
import { modelFiles } from '../render/gltf.ts';
import { warmPortraits } from '../render/portrait-studio.ts';
import { renderer, scene, stage } from '../render/render.ts';
import { texturesReady } from '../render/texture-queue.ts';
import { texturesLanded } from '../render/textures-later.ts';
import { newGame } from '../sim/game.ts';
import { loadStag, needsStag } from '../thornwood/view.ts';
import { loadSoldierModels } from '../units/unit-view.ts';
import { cliffReady } from '../world/cliff-rock.ts';
import { worldBuilding, worldView } from '../world/world.ts';
import { loadZombieModels } from '../zombies/zombie-view.ts';
import { menuTurn, playerWaits } from './engine-bridge.ts';
import { ALLOW_WEBGL, NO_DRAW, TEST } from './env.ts';
import { compileShaders, drawOnly, drawParts, drawScene, drawShown, rushShaders, shaderStage } from './shader-stage.ts';
import { earlyShaders } from './shaders-early.ts';

const LAB = import.meta.env.MODE === 'model-lab';
/** The field bosses of this map that aren't loaded yet. */
const needsLords = (): boolean => needsGuardians() || needsStag();
const loadLords = (): Promise<unknown> => Promise.all([needsGuardians() && loadGuardians(), needsStag() && loadStag()]);

let ready: Promise<void> | null = null;

let textures: Promise<unknown> | null = null;
/** Settles once the common models' textures are all on the GPU, also those that follow during play. */
export const allTextures = (): Promise<unknown> | null => textures;
/** The common models' textures, or for a waiting player those that the scene shows. Without drawing none ever reach
 *  the GPU, so there is nothing to wait for. */
export function pictureReady(): Promise<void> {
  if (NO_DRAW) return Promise.resolve();
  textures ??= Promise.all([modelFiles.done(), texturesLanded()]);
  return texturesReady(textures);
}

const drawAll = (): void => {
  drawScene();
  warmPortraits();
};

/** A last real draw, so that nothing is left to send: of everything, a few objects a frame behind the menu; for a
 *  waiting player only of what is shown. */
async function drawReady(): Promise<void> {
  for (const draw of [...drawParts(LOAD.drawn), warmPortraits]) {
    await menuTurn();
    if (playerWaits()) return drawShown();
    draw();
  }
}

async function run(): Promise<void> {
  if (LAB) void import('../dev/lab-files.ts').then((m) => m.readFirst());
  // the slowest shader of all, so it goes first
  const buildings = NO_DRAW ? null : compileShaders(drawOnly(buildingMeshes));
  // what stands in the scene without a model of its own: the effects of heroes and bosses, slow ones among them
  const effects = NO_DRAW || LAB ? null : compileShaders(drawOnly(scene));
  const models = Promise.all([loadGlbHeroes(), loadWyrm(), loadBossGlb(), loadSoldierModels(), loadZombieModels()]);
  await menuTurn();
  // a match on this map then needs no rebuild; test pages keep the default map
  if (LAB) newGame(1, 1, (await import('../dev/sky/field-fixture.ts')).FIELD_MAP);
  else if (ALLOW_WEBGL) newGame(1);
  else newGame(difficulty.value, 1, mapChoice.value, rulesChoice.value);
  await Promise.all([worldView(), models, loadField(), needsLords() && loadLords()]);
  if (NO_DRAW) return;
  if (LAB) {
    // its first page builds what it shows, and the rest once it is open
    await Promise.all([modelFiles.done(), texturesLanded(), baked, cliffReady, stage.drawn]);
    compileLate(renderer);
    return;
  }
  await shaderStage();
  await compileShaders(drawAll);
  await Promise.all([buildings, effects, earlyShaders, pictureReady(), baked, cliffReady, stage.drawn]);
  await drawReady();
  await gpuIdle(renderer);
  // models that arrive during a match compile without freezing it (tests wait for complete frames instead)
  if (!TEST) compileLate(renderer);
}

let addingActors = false;
export const preparingMatch = (): boolean => addingActors || worldBuilding();

/** Starting, loading or replaying a different map can introduce the canyon for the first time. */
export function matchView(): Promise<void> | null {
  const world = worldView();
  const field = loadField();
  const giants = needsLords();
  if (!giants && !field) return world;
  addingActors = true;
  return Promise.all([world, field, giants && loadLords()])
    .then(async () => {
      await compileShaders(drawAll);
      await texturesReady(texturesLanded());
      await drawReady();
      await gpuIdle(renderer);
    })
    .finally(() => {
      addingActors = false;
    });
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
  rushShaders();
  return prepare();
}
