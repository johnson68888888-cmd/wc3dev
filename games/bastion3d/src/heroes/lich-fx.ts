// Frost knight effects: crystalline Frost Nova burst, the runeblade's cleave and shatter, ghouls raised and dissolved,
// Frost Wyrm arrival and breath impacts, with 3D ice (lich-ice-fx.ts) and summoning circles (summon-fx.ts).
// Meshes join `scene` at module load so warmUp() compiles every shader once (0 late compiles).
import { burst, FxInstances } from '@wc3dev/render';
import { frostAt } from '../audio/sound-at.ts';
import { BURSTS } from '../data/fx.ts';
import { FROST_LIGHT } from '../data/summon-fx.ts';
import { fxFlash, onFxStep } from '../fx/fx.ts';
import { GLOW } from '../fx/glows.ts';
import { FX, fxDust } from '../fx/particles.ts';
import { camShake } from '../render/camera.ts';
import { inView } from '../render/in-view.ts';
import { scene } from '../render/render.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { heroUnit } from './hero.ts';
import { lichAuraReset } from './lich-aura.ts';
import { fxFrostWisps, fxIceBurst, fxIceShards, lichIceReset, lichIceStep } from './lich-ice-fx.ts';
import { startRite } from './rite-calls.ts';
import { discGeo } from './skill-mats.ts';
import { fxGateBurst, fxGhoulRise, summonFxReset } from './summon-fx.ts';

const frostNovas = new FxInstances(discGeo(), GLOW.nova, 14);
frostNovas.mesh.renderOrder = 2;
scene.add(frostNovas.mesh);

/** A frost tower's shot bursts at (x, z), radius `r`. */
export function towerFrostHit(x: number, z: number, r: number): void {
  const y = groundY(x, z);
  frostNovas.fire({ x, y: y + 0.08, z, dx: 0, dy: 0, dz: 1, sx: r, sy: 0.5, sz: r, life: 0.6 });
  fxIceShards(x, y + 0.3, z, 6, 2.3, 1.4);
  frostAt(x, z, false);
}

/** 霜冻新星 at (x, z), radius `r`: ice breaks out from the middle to the rim (rites-frost.ts). */
export function fxFrostNova(x: number, z: number, r: number): void {
  startRite('frost', x, z, r);
  fxFlash(x, groundY(x, z) + 1.4, z, 36, FROST_LIGHT.flash);
}

/** the runeblade passive freeze impact at (x, z): icy cleave arc + erupting crystal spike + ice shatter. */
export function fxFrostBite(x: number, z: number, r: number): void {
  const y = groundY(x, z);
  const sz = Math.max(1.9, r);
  frostNovas.fire({ x, y: y + 0.12, z, dx: 0, dy: 0, dz: 1, sx: sz, sy: 1, sz, life: 0.6 });
  fxIceBurst(x, z, 0.92, true);
  fxIceShards(x, y + 0.85, z, 18, 4.4, 2.6);
  fxFlash(x, y + 1.0, z, 18, FROST_LIGHT.flash);
}

/** Frost Wyrm dramatic glacial arrival burst around frost knight at (x, z). */
export function fxWyrmArrive(x: number, z: number, r: number): void {
  fxGateBurst(x, z);
  startRite('frost', x, z, r);
}

/** Frost Wyrm breath ground impact at (x, z) with radius `r`: cryo crater + erupting ice spires + shards; a crit adds
 *  an ice burst and a harder shake. */
export function fxWyrmImpact(x: number, z: number, r: number, crit = false): void {
  const y = groundY(x, z);
  if (crit) {
    fxIceBurst(x, z, 1.1, false);
    fxFlash(x, y + 1.6, z, 44, FROST_LIGHT.flash);
    if (inView(x, z, 6)) camShake(0.2);
  }
  startRite('breath', x, z, r, 0, 0, crit ? 1 : 0.6);
  fxFlash(x, y + 1.2, z, 30, FROST_LIGHT.flash);
}

/** A ghoul rises at (x, z), or dissolves there in a cold burst. */
export function fxSummonPoof(x: number, z: number, born: boolean): void {
  if (born) {
    fxGhoulRise(x, z);
    startRite('grave', x, z, 1.2);
    return;
  }
  const y = groundY(x, z);
  frostNovas.fire({ x, y: y + 0.11, z, dx: 0, dy: 0, dz: 1, sx: 1.15, sy: 1, sz: 1.15, life: 0.62 });
  fxFrostWisps(x, y + 0.3, z, 6, 0.7);
  fxDust(x, z, 5, 1.4, 0.65, 0.8);
}

/** New game: clear the frost pools, 3D crystals and summoning circles. */
export function lichFxReset(): void {
  frostNovas.clear();
  lichIceReset();
  summonFxReset();
  lichAuraReset();
}

let bladeMote = 0;
onFxStep((dt) => {
  frostNovas.step(dt);
  lichIceStep(dt);
  const s = G.hero.kind === 'lichking' ? heroUnit() : null;
  if (!s) return;
  // a few cold motes off the runeblade, Death Aura or not
  bladeMote += dt * 3;
  for (; bladeMote >= 1; bladeMote--) burst(FX.souls, s.x, groundY(s.x, s.z) + 0.4, s.z, 1, BURSTS.motes);
});
