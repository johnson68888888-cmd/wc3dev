// HUD state: signals the game writes and the Preact HUD reads, plus messages and the tooltip.
import { signal } from '@preact/signals';
import type { PointOrder } from '@wc3dev/rts/sim';
import type { ComponentChildren } from 'preact';
import { DEFAULT_MAP, type MapSpec } from '../data/map.ts';
import type { SkillKey } from '../data/skills.ts';
import { HUD } from '../data/view.ts';
import { TEST } from '../env.ts';
import type { IconProps } from './icons/icon.tsx';

/** Bumped a few times a second and after UI actions: components reading live game objects re-render. */
export const tick = signal(0);
export function refresh(): void {
  tick.value++;
}

/** aria-pressed value ("false" must be spelled out, not dropped) */
export const pressed = (on: boolean): 'true' | 'false' => (on ? 'true' : 'false');

/** The page session, not the game (neither saved nor hashed): a game is running; sim speed, 0 = paused. */
export const SESSION = { started: false, speed: 1 };

export const menuOpen = signal(true);
/** a quick save exists: the menu offers to continue */
export const canContinue = signal(false);
/** null while playing; true / false once the end screen shows */
export const endResult = signal<boolean | null>(null);
export const bossShown = signal(false);
/** boss hit points / max (boss-view.ts writes it every frame; the bar re-renders only when it changes) */
export const bossHp = signal(1);
/** A great drop's announcement: its name and look ('q3' purple, 'q4' orange, 'set'); `id` restarts the animation. */
export const lootBanner = signal<{ id: number; name: string; look: string; flash: boolean } | null>(null);
/** chosen difficulty (wave size multiplier), shared by the menu and the end screen */
export const difficulty = signal(1);
/** map picked in the lobby (the next game's map) */
export const mapChoice = signal<MapSpec>(DEFAULT_MAP);
/** a new game's map is being laid out and built: the start buttons say so */
export const starting = signal(false);
/** the build menu is open: the build keys pick a building instead of recalling a control group */
export const buildMenu = signal(false);
/** The hero's inventory slot picked up to move (right click), or -1. */
export const heldItem = signal(-1);
/** What waits for a target click: a point order, or a hero skill aimed at a point. */
export type Aim = PointOrder | SkillKey;
/** an order or skill waiting for its target: the next left click gives it, right click or Esc drops it */
export const aim = signal<Aim | null>(null);
/** the hero's learn page is open: the skill keys learn instead of cast */
export const learnMenu = signal(false);
/** A forge action waiting for an inventory slot click (hero-card.ts forge buttons), or ''. */
export type ForgeAct = '' | 'salvage' | 'gearUp' | 'reroll' | 'socket' | 'devour';
export const forgeMode = signal<ForgeAct>('');
/** box select rectangle in screen px while dragging, else null */
export const selBox = signal<{ x: number; y: number; w: number; h: number } | null>(null);
/** touch placement confirm bar: null hidden; n = buildable footprints of a dragged line or row, -1 for one building */
export const touchConfirm = signal<{ ok: boolean; n: number } | null>(null);

export type Msg = { id: number; text: string; cls: string; fading: boolean };
export const msgs = signal<readonly Msg[]>([]);
let msgId = 0;

/** Message line under the top bar; cls '' | 'good' | 'warn'. Plain messages are muted in #test mode. */
export function msg(text: string, cls = ''): void {
  if (TEST && !cls) return;
  const id = msgId++;
  msgs.value = [...msgs.value, { id, text, cls, fading: false }].slice(-HUD.msgMax);
  setTimeout(() => {
    msgs.value = msgs.value.map((m) => (m.id === id ? { ...m, fading: true } : m));
    setTimeout(() => {
      msgs.value = msgs.value.filter((m) => m.id !== id);
    }, HUD.msgFadeMs);
  }, HUD.msgShowMs);
}

/** What a tip line says, for its colour: base stat, affix, set (on: piece carried / bonus active), legendary or
 *  special effect, socket, curse, flavour (how it works, price, controls). */
export type TipLineKind = 'stat' | 'affix' | 'set' | 'legend' | 'socket' | 'curse' | 'flavour';
export interface TipLine {
  kind: TipLineKind;
  text: string;
  on?: boolean;
}
/** One stat's change if the item replaced the compared one; good: the hero gets stronger. */
export interface TipDelta {
  text: string;
  good: boolean;
}
/** An item tip: title in its look's colour ('q0'–'q4', 'set'), icon, subtitle (quality, base, item level), lines, and
 *  the compare block against carried gear of the same kind. Built by gear-text.ts, drawn by overlays.tsx. */
export interface ItemTip {
  title: string;
  look: string;
  icon: IconProps;
  sub: string;
  lines: readonly TipLine[];
  vs: { name: string; rows: readonly TipDelta[] } | null;
}

/** body or item: what it shows; anchor: show above this rect; null: the caller moves it with moveTip every frame. */
export type TipState = { body?: ComponentChildren; item?: ItemTip; anchor: DOMRect | null };
export const tip = signal<TipState | null>(null);
export function hideTip(): void {
  tip.value = null;
}
/** Shows a tip above the hovered element; mouse only (touch has no hover). */
export function showTip(t: Omit<TipState, 'anchor'>, e: PointerEvent): void {
  if (e.pointerType !== 'mouse') return;
  tip.value = { ...t, anchor: (e.currentTarget as HTMLElement).getBoundingClientRect() };
}

const tipPos = { el: null as HTMLElement | null, x: Number.NaN, y: Number.NaN };
export function tipElement(el: HTMLElement | null): void {
  tipPos.el = el;
  tipPos.x = tipPos.y = Number.NaN;
}
/** Puts the tooltip next to the pointer; writes styles only when the position changed. */
export function moveTip(px: number, py: number): void {
  const el = tipPos.el;
  if (!el || (px === tipPos.x && py === tipPos.y)) return;
  tipPos.x = px;
  tipPos.y = py;
  el.style.left = `${Math.min(innerWidth - HUD.tipRoom, px + HUD.tipCursor)}px`;
  el.style.top = `${py + HUD.tipCursor}px`;
}
