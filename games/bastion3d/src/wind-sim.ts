// Sim wind: a pure function of the map seed, weather and time (no stored state, nothing in a save); fire spread reads
// it and the view's wind-state.ts takes its direction from it, so smoke and fire agree.
import { rngStream } from '@wc3dev/core';
import { WIND_SIM } from './data/fire.ts';
import type { MapSpec } from './data/map.ts';
import { G } from './game-state.ts';

export interface SimWind {
  /** Direction the wind blows toward, rad (x = cos, z = sin). */
  dir: number;
  /** Strength 0..1. */
  amp: number;
}

const TAU = Math.PI * 2;
/** Phases of the sines (start direction, 2 turns, 2 gusts) for one seed. */
const phase = new Float64Array(5);
let phaseSeed = Number.NaN;
const out: SimWind = { dir: 0, amp: 0 };

/** The wind of `seed` and `weather` at time t s. Returns a shared object: read it before the next call. */
export function windOf(seed: number, weather: MapSpec['weather'], t: number): SimWind {
  if (seed !== phaseSeed) {
    const r = rngStream(seed, 'wind-sim');
    for (let i = 0; i < phase.length; i++) phase[i] = r() * TAU;
    phaseSeed = seed;
  }
  const T = WIND_SIM.turn;
  out.dir =
    phase[0] +
    T[0].swing * Math.sin((TAU * t) / T[0].period + phase[1]) +
    T[1].swing * Math.sin((TAU * t) / T[1].period + phase[2]);
  const W = WIND_SIM.weather[weather];
  const g = WIND_SIM.gustPeriod;
  const gust = 0.6 * Math.sin((TAU * t) / g[0] + phase[3]) + 0.4 * Math.sin((TAU * t) / g[1] + phase[4]);
  out.amp = Math.min(1, Math.max(0, W.base + W.gust * gust));
  return out;
}

/** The current game's wind at time t s. */
export const windAt = (t: number): SimWind => windOf(G.map.seed, G.map.weather, t);
