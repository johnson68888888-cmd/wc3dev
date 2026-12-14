// Wind of the map (view only, never in the sim or a save): the direction comes from the sim wind (wind-sim.ts), the
// strength is a wandering base plus gusts from its own seeded stream. weather-view.ts steps it and feeds the shader
// uniforms.
import { type Rng, rngStream } from '@wc3dev/core';
import type { WindVel } from '@wc3dev/render';
import type { MapSpec } from '../data/map.ts';
import { WATER_LOOK } from '../data/terrain.ts';
import { WIND_STATE, type WindMood } from '../data/weather.ts';
import { windOf } from './wind-sim.ts';

const S = WIND_STATE;
type Range = readonly [number, number];

export class WindState implements WindVel {
  /** Direction the wind blows toward, rad (x = cos, z = sin): the sim wind's. */
  dir = 0;
  /** Strength 0..1. */
  amp = 0;
  /** Velocity on the ground plane, m/s. */
  x = 0;
  z = 0;
  /** Water ripple clock, s: advances faster in wind, so a gust changes its speed, never its phase. */
  waterT = 0;
  private rnd: Rng = rngStream(0, 'wind');
  private mood: WindMood = S.weather.clear;
  private seed = 0;
  private weather: MapSpec['weather'] = 'clear';
  private base = 0;
  private baseGoal = 0;
  private baseWait = 0;
  private gust = 0;
  private gustGoal = 0;
  private gustWait = 0;

  /** Restarts from the map seed and weather (rain gusts hardest). */
  reset(seed: number, weather: keyof typeof S.weather): void {
    this.rnd = rngStream(seed, 'wind');
    this.seed = seed;
    this.weather = weather;
    this.mood = S.weather[weather];
    this.dir = windOf(seed, weather, 0).dir;
    this.base = this.baseGoal = this.span(this.mood.base);
    this.baseWait = this.span(S.baseEvery);
    this.gust = this.gustGoal = 0;
    this.gustWait = this.span(this.mood.gap);
    this.waterT = 0;
    this.apply();
  }

  /** Advances dt s of real time; `simTime` is the game clock the direction is read at. */
  step(dt: number, simTime: number): void {
    this.dir = windOf(this.seed, this.weather, simTime).dir;
    this.baseWait -= dt;
    if (this.baseWait <= 0) {
      this.baseWait += this.span(S.baseEvery);
      this.baseGoal = this.span(this.mood.base);
    }
    this.base += (this.baseGoal - this.base) * Math.min(1, S.baseEase * dt);
    this.gustWait -= dt;
    if (this.gustWait <= 0) {
      this.gustWait += this.span(this.mood.gap);
      this.gustGoal = this.span(this.mood.gust);
    }
    // a gust rises to its height, then the goal drops to 0 and it dies away
    if (this.gust < this.gustGoal) {
      this.gust = Math.min(this.gustGoal, this.gust + S.attack * dt);
      if (this.gust >= this.gustGoal) this.gustGoal = 0;
    } else this.gust = Math.max(0, this.gust - S.decay * dt);
    this.apply();
    this.waterT += dt * (1 + WATER_LOOK.windRate * this.amp);
  }

  private apply(): void {
    this.amp = Math.min(1, this.base + this.gust);
    this.x = Math.cos(this.dir) * this.amp * S.speed;
    this.z = Math.sin(this.dir) * this.amp * S.speed;
  }

  private span(r: Range): number {
    return r[0] + (r[1] - r[0]) * this.rnd();
  }
}

/** The map's wind. */
export const wind = new WindState();
