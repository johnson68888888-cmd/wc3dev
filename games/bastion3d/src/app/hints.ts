// First-time hint runtime: turns game events and time into at most one visible callout, each hint once ever.
import { signal } from '@preact/signals';
import { HINT_TUNE, HINTS, type HintDef, type HintTrigger } from '../data/hints.ts';
import { skillPoints } from '../heroes/hero-skills.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { PREFS, setPref } from './prefs.ts';

/** The callout on screen (null: none). */
export const hintShown = signal<HintDef | null>(null);
let waiting: HintDef[] = [];
let shownT = 0;
let lowT = 0;

function show(h: HintDef): void {
  hintShown.value = h;
  shownT = 0;
}

/** Fires every hint of `on` that is on and unseen: it is marked seen now and shown when the screen is free. */
export function hintFire(on: HintTrigger): void {
  if (!PREFS.hints) return;
  for (const h of HINTS) {
    if (h.on !== on || PREFS.hintsSeen.includes(h.id)) continue;
    setPref('hintsSeen', [...PREFS.hintsSeen, h.id]);
    if (hintShown.value) waiting.push(h);
    else show(h);
  }
}

/** Closes the callout; the next waiting one takes its place. */
export function hintDismiss(): void {
  const next = waiting.shift();
  if (next) show(next);
  else hintShown.value = null;
}

/** Settings 重置提示: every hint may show again. */
export function hintsReset(): void {
  setPref('hintsSeen', []);
}

/** New game: drop the callout and clocks (seen hints stay seen). */
export function hintsNewGame(): void {
  waiting = [];
  hintShown.value = null;
  shownT = 0;
  lowT = 0;
}

/** Fires hints for the events queued this step; call before the queue is cleared. */
export function hintsScan(): void {
  for (let i = 0; i < EV.n; i++) {
    switch (EV.kind[i]) {
      case E.placed:
        hintFire('placed');
        break;
      case E.waveWarn:
        hintFire('waveWarn');
        break;
      case E.waveStart: {
        const stale = (h: HintDef) => h.on === 'waveWarn' || (G.siege.ruin !== undefined && h.on === 'night');
        waiting = waiting.filter((h) => !stale(h));
        if (hintShown.value && stale(hintShown.value)) hintDismiss();
        break;
      }
      case E.itemDrop:
        hintFire('itemDrop');
        break;
      case E.nightFall:
        if (G.siege.ruin === undefined) hintFire('night');
        break;
      case E.heroFell:
        hintFire('heroFell');
        break;
      case E.champion:
        hintFire('champion');
        break;
      case E.heroLevel:
        if (skillPoints() > 0) hintFire('levelUp');
        break;
    }
  }
}

/** One sim step: the callout times out, and gold left low for a while fires lowGold. */
export function hintsStep(dt: number): void {
  if (hintShown.value) {
    shownT += dt;
    if (shownT >= HINT_TUNE.showS) hintDismiss();
  }
  lowT = wallet(HUMAN).gold < HINT_TUNE.lowGold ? lowT + dt : 0;
  if (lowT >= HINT_TUNE.lowGoldS) hintFire('lowGold');
}
