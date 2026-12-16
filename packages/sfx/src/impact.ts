// Synthetic impacts with a short transient and a low-frequency body.
import type { StepVoice } from './step.ts';

/** What the impacts need from `Sfx`: the thump, a noise source and the shared one-source player. */
export type ImpactKit = { thump: (v: number) => void; noise: () => AudioBufferSourceNode; voice: StepVoice };

/** Low-passed noise sweeping from `f0` down to `f1` over `sweep` seconds. */
function rumble(c: AudioContext, k: ImpactKit, f0: number, f1: number, sweep: number, peak: number, dec: number): void {
  const t = c.currentTime;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + sweep);
  k.voice(k.noise(), t, dec + 0.2, [0.01, peak, dec], f);
}

export function playCrash(c: AudioContext, k: ImpactKit): void {
  k.thump(1.2);
  rumble(c, k, 2600, 300, 1.0, 0.7, 1.1);
}

/** Escapement click and reversed air, converging on a downbeat. */
export function playEscapement(c: AudioContext, k: ImpactKit): void {
  const o = c.createOscillator();
  const t = c.currentTime;
  o.frequency.setValueAtTime(1750, t);
  o.frequency.exponentialRampToValueAtTime(610, t + 0.032);
  k.voice(o, t, 0.22, [0.001, 0.09, 0.152]);
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(470, t);
  f.frequency.exponentialRampToValueAtTime(3000, t + 0.184);
  k.voice(k.noise(), t, 0.23, [0.12, 0.27, 0.212], f);
}

const partials = [86, 172.9, 204.8, 346.1, 458.5];
export function playSlam(c: AudioContext, k: ImpactKit, bell = false): void {
  if (bell) {
    k.voice(k.noise(), c.currentTime + 0.081, 0.143, [0.002, 0.35, 0.109]);
    for (const [j, hz] of partials.entries()) {
      const o = c.createOscillator();
      o.frequency.value = hz;
      const decay = 2.95 - j * 0.4;
      k.voice(o, c.currentTime + 0.007 * j, decay + 0.06, [0.004, 0.31 / (1 + j * 0.58), decay]);
    }
  }
  k.thump(1.8);
  rumble(c, k, 2200, 200, 1.4, bell ? 0.51 : 0.9, 1.6);
  const o = c.createOscillator();
  o.frequency.value = 38;
  k.voice(o, c.currentTime, 1.7, [0.02, 0.7, 1.5]);
}

export function playCrack(c: AudioContext, k: ImpactKit): void {
  const t = c.currentTime;
  k.thump(0.71);
  k.voice(k.noise(), t, 0.094, [0.001, 0.84, 0.052]);
  rumble(c, k, 3800, 350, 0.135, 0.79, 0.186);
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 790;
  k.voice(k.noise(), t + 0.092, 0.4, [0.014, 0.19, 0.29], f);
}
