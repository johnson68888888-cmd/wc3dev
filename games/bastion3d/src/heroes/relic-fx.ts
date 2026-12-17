// Ground fissures, frost and the afterimage share the battlefield's pooled lights, embers and ice geometry.
import { emit } from '@wc3dev/render';
import { fxFlash, fxShock, onFxStep } from '../fx/fx.ts';
import { FX, fxSparks } from '../fx/particles.ts';
import { inView } from '../render/in-view.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { fxFrostWisps, fxIceBurst, fxIceRing } from './lich-ice-fx.ts';

function slash(x: number, z: number, y: number, r: number): void {
  for (let j = -28; j <= 28; j++) {
    const u = j / 28;
    emit(FX.wisps, x + u * r, y + 0.85 + u * 0.58, z + 0.85 - u * u * r, 0, 0.24, 0, 0.32, 0.45 * (1 - u * u) + 0.09);
    emit(FX.souls, x + u * r, y + 0.82 + u * 0.58, z + 0.86 - u * u * r, 0, 0, 0, 0.16, 0.14);
  }
}
export function relicFx(x: number, _y: number, z: number, r: number, id: number): void {
  if (!inView(x, z, r + 1)) return;
  const y = groundY(x, z);
  if (id === 1 || id === 3) {
    fxIceBurst(x, z, id === 1 ? 1.35 : 1, true);
    fxIceRing(x, z, r * 0.86, id === 1 ? 14 : 8, 0.85, id === 1 ? 3.9 : 0.7);
    fxFlash(x, y + 1, z, 25, 0x58deff);
    return;
  }
  fxFlash(x, y + 1, z, 22, id === 0 || id === 4 ? 0xff9f38 : 0xff123a);
  if (id === 2) slash(x, z, y, r);
  else if (id === 5) swirl(x, y, z);
  else {
    fxShock(x, z, r, true);
    fxSparks(x, y + 0.32, z, 38, 5);
  }
}
function swirl(x: number, y: number, z: number): void {
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    emit(
      FX.wisps,
      x + 0.86 * Math.sin(a),
      y + 0.7,
      z + 0.86 * Math.cos(a),
      -1.5 * Math.cos(a),
      2,
      1.5 * Math.sin(a),
      0.57,
      0.45,
    );
  }
}
let beat = 0;
onFxStep((dt) => {
  beat += dt;
  if (beat < 0.09) return;
  beat = 0;
  for (const f of G.hero.fields) {
    if (!inView(f.x, f.z, f.r)) continue;
    if (f.kind === 'drake') fxFrostWisps(f.x, groundY(f.x, f.z) + 0.12, f.z, 9, f.r * 0.91);
    if (f.kind !== 'rift') continue;
    for (let j = 0; j < 7; j++)
      for (let i = 1; i < 11; i++) {
        const a = 0.87 * j + 0.12 * Math.sin(i * 2 + j);
        const d = (i * f.r) / 11;
        const x = f.x + d * Math.cos(a);
        const z = f.z + d * Math.sin(a);
        emit(FX.embers, x, groundY(x, z) + 0.05, z, 0, 0.29, 0, 0.19, 0.13);
      }
  }
});
