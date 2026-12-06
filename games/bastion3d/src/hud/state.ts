// HUD state: signals the game writes and the Preact HUD reads, plus messages and the tooltip.
import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { TEST } from '../env.ts';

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
/** chosen difficulty (wave size multiplier), shared by the menu and the end screen */
export const difficulty = signal(1);
/** touch placement confirm bar: null hidden; n = buildable footprints of a wall line, -1 for one building */
export const touchConfirm = signal<{ ok: boolean; n: number } | null>(null);

export type Msg = { id: number; text: string; cls: string; fading: boolean };
export const msgs = signal<readonly Msg[]>([]);
const MSG_MAX = 4;
const MSG_SHOW_MS = 4500;
const MSG_FADE_MS = 700;
let msgId = 0;

/** Message line under the top bar; cls '' | 'good' | 'warn'. Plain messages are muted in #test mode. */
export function msg(text: string, cls = ''): void {
  if (TEST && !cls) return;
  const id = msgId++;
  msgs.value = [...msgs.value, { id, text, cls, fading: false }].slice(-MSG_MAX);
  setTimeout(() => {
    msgs.value = msgs.value.map((m) => (m.id === id ? { ...m, fading: true } : m));
    setTimeout(() => {
      msgs.value = msgs.value.filter((m) => m.id !== id);
    }, MSG_FADE_MS);
  }, MSG_SHOW_MS);
}

/** anchor: show above this rect; null: the caller moves it with moveTip every frame. */
export type TipState = { body: ComponentChildren; anchor: DOMRect | null };
export const tip = signal<TipState | null>(null);
export function hideTip(): void {
  tip.value = null;
}

/** Room kept at the screen's right edge for the tooltip, px: #tip's max-width (style/bottom.css) + a margin. */
export const TIP_ROOM = 270;
/** Free tooltip offset from the pointer, px. */
const TIP_CURSOR = 18;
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
  el.style.left = `${Math.min(innerWidth - TIP_ROOM, px + TIP_CURSOR)}px`;
  el.style.top = `${py + TIP_CURSOR}px`;
}
