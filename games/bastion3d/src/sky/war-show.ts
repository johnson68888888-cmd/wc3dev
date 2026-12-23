// Every shot and blast of the forge by kind: how long it shows, how hard it is felt, and who draws it.
import { hitstopTrigger } from '../fx/hitstop.ts';
import { camShake } from '../render/camera.ts';
import { crater, kickOff } from './ascended-show.ts';
import { cut, seal } from './blade-show.ts';
import { fist, gale, quake, rend } from './blow-show.ts';
import { furrow, geyser, squall, unveil } from './boss-show.ts';
import { leap, mendLight, pulse, rift } from './cast-show.ts';
import { maul } from './claw-show.ts';
import { cleft } from './cleft-show.ts';
import { fulgur, scythes } from './dragon-show.ts';
import { crown, gnash, starfire } from './drake-show.ts';
import { night, secondWall, sunk, supernova } from './end-show.ts';
import { slamDown, weightless } from './gravity-show.ts';
import { parting, slash, verdict } from './judge-show.ts';
import { boom, lift, muzzle, pock, spark, tracer } from './powder-show.ts';
import { type Sees, SHOW_REACH } from './sight.ts';
import type { Tempest } from './storm.ts';
import { crush, dig, shatter } from './titan-show.ts';
import type { Show } from './tones.ts';
import { chain, doom, forked, lanceShot, novaBlast, railWake } from './volt-show.ts';
import { type Note, WAR } from './war.ts';
import { burst, shock } from './yard-show.ts';

const SHOWS: Partial<Record<Note['kind'], readonly [life: number, shake: number, show: Show]>> = {
  muzzle: [1.1, 0.04, muzzle],
  boom: [2.7, 0.05, boom],
  pock: [1.6, 0.03, pock],
  tracer: [0.6, 0.006, tracer],
  rail: [1.3, 0.16, railWake],
  fork: [1.2, 0.1, forked],
  chain: [1, 0.05, chain],
  lance: [1.4, 0.2, lanceShot],
  lift: [2.3, 0.12, lift],
  doom: [4, 0.4, doom],
  nova: [1.6, 0.05, novaBlast],
  spark: [0.6, 0, spark],
  shock: [0.35, 0.01, shock],
  burst: [1.4, 0.45, burst],
  fist: [1.1, 0.14, fist],
  quake: [2.6, 0.075, quake],
  rend: [1.1, 0.07, rend],
  fulgur: [2.2, 0.08, fulgur],
  scythes: [1.6, 0.01, scythes],
  gale: [2.2, 0, gale],
  cut: [0.4, 0.025, cut],
  seal: [2, 0, seal],
  verdict: [2.2, 0, verdict],
  leap: [0.9, 0.05, leap],
  pulse: [0.9, 0.05, pulse],
  mend: [1.2, 0, mendLight],
  rift: [4, 0.02, rift],
  starfire: [2.2, 0.012, starfire],
  gnash: [0.5, 0.09, gnash],
  crown: [3.2, 0.085, crown],
  slash: [0.35, 0.02, slash],
  parting: [1, 0.01, parting],
  crush: [2.7, 0.09, crush],
  dig: [2.3, 0.3, dig],
  shatter: [3.2, 0.085, shatter],
  squall: [1.5, 0.025, squall],
  geyser: [1.9, 0.045, geyser],
  furrow: [4, 0.012, furrow],
  unveil: [1.1, 0.4, unveil],
  maul: [2.4, 0.03, maul],
  launch: [2.7, 0.08, kickOff],
  crater: [6, 0.09, crater],
  cleft: [4, 0.028, cleft],
  weightless: [2.1, 0.02, weightless],
  slam: [2.8, 0.09, slamDown],
  night: [6.3, 0.012, night],
  sunk: [0.9, 0.12, sunk],
  supernova: [6, 0.065, supernova],
  aftershock: [1.8, 0.05, secondWall],
};
/** Blows heavy enough to hold the picture for an instant. */
const STOPS: Partial<Record<Note['kind'], number>> = {
  fist: 0.03,
  quake: 0.055,
  fulgur: 0.05,
  crown: 0.075,
  crush: 0.035,
  shatter: 0.09,
  rift: 0.05,
  maul: 0.055,
  crater: 0.09,
  cleft: 0.1,
  slam: 0.09,
  supernova: 0.11,
  sunk: 0.06,
};
let felt = 0;
/** Draws everything that has happened; `lag` is how far the picture runs behind the clock. */
export function drawWar(s: Tempest, lag: number, sees: Sees): void {
  const now = WAR.time - lag;
  for (const n of WAR.notes) {
    const show = SHOWS[n.kind];
    const a = now - n.at;
    if (!show || a < 0 || a > show[0] || !sees(n.x, n.z, SHOW_REACH)) continue;
    if (n.at > felt) camShake(n.kind === 'boom' ? show[1] * n.size ** 1.3 * 0.7 : show[1] * n.size);
    if (n.at > felt && STOPS[n.kind]) hitstopTrigger(STOPS[n.kind] ?? 0);
    show[2](s, n, a);
  }
  felt = now;
}
