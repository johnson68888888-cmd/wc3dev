// HUD and hotkey actions on the hero's skills: learn, pick a talent, cast; aimed skills and orders get their target.

import { PREFS } from '../app/prefs.ts';
import { SKILL, type SkillKey } from '../data/skills.ts';
import { fxMarker } from '../fx/order-marker.ts';
import { heroUnit } from '../heroes/hero.ts';
import { castCheck } from '../heroes/hero-skills.ts';
import { selectNone } from '../input/picking.ts';
import { inSubgroup, sel } from '../input/selection.ts';
import { command } from '../sim/commands.ts';
import { type Drop, G } from '../sim/game-state.ts';
import type { DropId } from '../sim/ids.ts';
import type { Soldier } from '../units/units.ts';
import { orderSelected, report, resumeIfPaused } from './actions.ts';
import { type Aim, aim, type ForgeAct, forgeMode, learnMenu, refresh } from './state.ts';
import { closeWorkshop } from './workshop.tsx';

const isSkill = (a: Aim): a is SkillKey => a in SKILL;

/** The living hero when it is selected (pickup orders). */
export function selHeroAny(): Soldier | undefined {
  const h = heroUnit();
  return h && sel.units.has(h) ? h : undefined;
}

/** The hero when it is selected and its kind is the active subgroup: the card, skill hotkeys and panel follow it. */
export function selHero(): Soldier | undefined {
  const h = selHeroAny();
  return h && inSubgroup(h.def) ? h : undefined;
}

/** Clicking a floating ground loot nameplate: walks the living hero straight to pick up drop `id`. */
export function pickupDrop(id: DropId): boolean {
  const d = G.loot.drops.find((o) => o.id === id);
  if (!d) return false;
  const why = command({ t: 'pickup', drop: id });
  report(why);
  if (!why) {
    fxMarker(d.x, d.z);
    resumeIfPaused();
  }
  return true;
}

/** Right click on item `k` on the ground: the selected hero goes to take it, other selected soldiers move there;
 *  false when the hero is not selected. */
export function pickupOrder(k: number): boolean {
  const d = G.loot.drops[k] as Drop | undefined;
  if (!d || !selHeroAny()) return false;
  const others = sel.units.size > 1 && orderSelected('move', d.x, d.z);
  const why = command({ t: 'pickup', drop: d.id });
  report(why);
  if (!why && !others) fxMarker(d.x, d.z);
  return true;
}

/** Hotkey: the hero takes the drops around it that the loot filter shows (掉落显示), the best first. */
export const pickAround = (): void => report(command({ t: 'pickArea', min: PREFS.lootMin }));

export const learnSkill = (skill: SkillKey): void => report(command({ t: 'learn', skill }));
export const craftArtifact = (): void => report(command({ t: 'craft' }));
export const pickTalent = (tier: number, pick: number): void => report(command({ t: 'talent', tier, pick }));

/** Card / hotkey: a point skill waits for a target click, a self skill goes at once; refusals show as messages. */
export function castSkill(skill: SkillKey): void {
  const h = selHero();
  if (!h) return;
  const why = castCheck(skill, h.x, h.z);
  if (why) report(why);
  else if (SKILL[skill].use === 'point') aim.value = skill;
  else {
    const err = command({ t: 'cast', skill, x: h.x, z: h.z });
    report(err);
    if (!err) resumeIfPaused();
  }
}

/** Right click on a cast button / Shift + skill key: flips the skill's autocast. */
export function toggleAutocast(skill: SkillKey): void {
  if (selHero()) report(command({ t: 'autocast', skill }));
}

/** A skill's hotkey (slot n = the hero kind's nth skill): learns while the learn page is open, else casts; with
 *  Shift (`alt`) flips its autocast. Ctrl+W / Ctrl+T close / open browser tabs, so Ctrl can't be the modifier. */
export function skillKey(skill: SkillKey, alt = false): void {
  if (learnMenu.value) learnSkill(skill);
  else if (alt) toggleAutocast(skill);
  else castSkill(skill);
}

/** Opens / closes the hero's learn page (only with the hero selected). */
export function toggleLearnMenu(): void {
  learnMenu.value = !learnMenu.value && !!selHero();
  refresh();
}

/** Gives the aimed order or skill at (x, z). False when nothing selected takes an order there. */
export function aimedAt(kind: Aim, x: number, z: number, queued = false): boolean {
  if (!isSkill(kind)) return orderSelected(kind, x, z, queued);
  const err = command({ t: 'cast', skill: kind, x, z });
  report(err);
  if (!err) resumeIfPaused();
  return true;
}

/** A forge button: enters that forge mode (every gear slot clicked gets it until right click or Esc), or leaves it. */
export function pickForge(k: Exclude<ForgeAct, ''>): void {
  closeWorkshop();
  forgeMode.value = forgeMode.value === k ? '' : k;
  refresh();
}

/** Leaves forge mode (right click, Esc); false when none was on. */
export function takeForge(): boolean {
  const on = forgeMode.value !== '';
  forgeMode.value = '';
  if (on) refresh();
  return on;
}

/** The altar's devour button: enters devour mode and selects the hero, so its inventory shows the gear to feed. */
export function devourAtAltar(): void {
  const h = heroUnit();
  if (forgeMode.value === 'devour' || !h) {
    takeForge();
    return;
  }
  forgeMode.value = 'devour';
  selectNone();
  sel.units.add(h);
  refresh();
}
