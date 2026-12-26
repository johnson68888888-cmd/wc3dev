// Where rank strikes, bursts, pots and the witch's calls show. The king's own blows go to scar/king-scars.ts.
import { thumpAt } from '../audio/sound-at.ts';
import { ZRANK } from '../data/zombies.ts';
import type { BurstKind, default as Bursts } from '../legion/bursts.d.mts';
import drawn from '../legion/bursts.mjs';
import { inView } from '../render/in-view.ts';
import { clearKing, type KingBlow, kingBlow } from '../scar/king-scars.ts';
import { clearScars } from '../scar/stage.ts';
import { E } from '../sim/events.ts';
import { onFxStep } from './fx.ts';
import { flushStrikes } from './strike-batch.ts';
import { clearTroopStrikes } from './troop-strikes.ts';

const bursts: typeof Bursts = drawn;
/** Metres round a strike that must be on screen for it to be drawn. */
const SEEN = 10;
const KING: Partial<Record<number, KingBlow>> = { [E.bossImpact]: 'slam', [E.bossNova]: 'nova', [E.bossEcho]: 'echo' };
export function clearStrikes(): void {
  bursts.clear();
  clearKing();
  clearScars();
  clearTroopStrikes();
  flushStrikes();
}
export function burstFx(kind: BurstKind, x: number, z: number, r: number, yaw = 0): void {
  if (inView(x, z, SEEN)) bursts.add(kind, x, z, r, yaw);
}
export function strikeFx(kind: number, x: number, z: number, yaw = 0, scale = 1): void {
  const king = KING[kind];
  if (king) kingBlow(king, x, z);
  else if (kind === ZRANK.elite) burstFx('rake', x, z, scale * 1.2, yaw);
  else if (kind === ZRANK.ram) {
    burstFx('splinters', x, z, 1.5, yaw);
    thumpAt(x, z, 0.28);
  }
}
onFxStep(bursts.step);
