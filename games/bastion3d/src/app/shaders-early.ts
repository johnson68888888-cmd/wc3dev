// Compiles the shaders that need no model while the models are still on their way: ground, water, weather and effects.
// engine.ts imports this before any module that waits for a model; list here only modules that don't
// (shaders-early.test.ts checks it).
import '../boss/boss-view.ts';
import '../boss/crater-view.ts';
import '../buildings/building-study-fx.ts';
import '../buildings/rally-view.ts';
import '../fire/flames.ts';
import '../fire/light-pool.ts';
import '../fire/scorch-view.ts';
import '../fire/tree-fire-view.ts';
import '../fx/blood-view.ts';
import '../fx/fx.ts';
import '../fx/order-marker.ts';
import '../fx/particles.ts';
import '../fx/ritual-batch.ts';
import '../fx/strike-batch.ts';
import '../heroes/guard-fx.ts';
import '../heroes/skill-fx.ts';
import '../heroes/summon-pools.ts';
import '../heroes/sun-brush.ts';
import '../trees/tree-fall.ts';
import '../units/footprint-view.ts';
import '../units/soldier-torch.ts';
import '../weather/weather-view.ts';
import '../world/ground.ts';
import '../world/water-view.ts';
import { scene } from '../render/render.ts';
import { NO_DRAW } from './env.ts';
import { compileShaders, drawOnly } from './shader-stage.ts';

const frame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

/** The rest compiles after it (prepare.ts). */
export const earlyShaders: Promise<void> = NO_DRAW ? Promise.resolve() : compileShaders(drawOnly(scene), frame);
