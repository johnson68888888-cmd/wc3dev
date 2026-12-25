// HUD state: signals the game writes and the Preact HUD reads, plus messages and the tooltip.
import { computed, signal } from '@preact/signals';
import type { PointOrder } from '@wc3dev/rts/sim';
import { TEST } from '../app/env.ts';
import { PREFS, setPref } from '../app/prefs.ts';
import { hasCollege, hasWorks } from '../buildings/contracts.ts';
import {
  BUILD_GROUPS,
  type BuildChoice,
  type BuildTab,
  buildTabs,
  FAVORITES_TAB,
  nextBuildTab,
} from '../data/build-tabs.ts';
import type { Cost } from '../data/buildings.ts';
import { HELL } from '../data/game.ts';
import type { MapSpec } from '../data/map.ts';
import { campaignRules, type GameRules } from '../data/rules.ts';
import type { SkillKey } from '../data/skills.ts';
import { HUD } from '../data/view.ts';
import type { SaveMeta } from '../save/save-meta.ts';
import { G } from '../sim/game-state.ts';
import type { IconProps } from './icons/icon.tsx';
import { toast } from './toast.ts';

/** Bumped a few times a second and after UI actions: components reading live game objects re-render. */
export const tick = signal(0);
export function refresh(): void {
  tick.value++;
}

/** aria-pressed value ("false" must be spelled out, not dropped) */
export const pressed = (on: boolean): 'true' | 'false' => (on ? 'true' : 'false');

/** The page session, not the game (neither saved nor hashed): a game is running; sim speed, 0 = paused; the game is
 *  a replay playing (read-only: nothing it does reaches the player's records). */
export const SESSION = { started: false, speed: 1, replay: false };
/** The replay bar while a replay plays: shown step of the last, a seek running, desync once the end is reached. */
export const replayBar = signal<{
  step: number;
  steps: number;
  speed: number;
  seeking: boolean;
  desync: boolean | null;
} | null>(null);

export const technology = signal(false);
export const menuOpen = signal(true);
/** In-game menu (Esc): closed, its main page, settings, save slots, or a confirmation page. */
export const gameMenu = signal<
  '' | 'main' | 'settings' | 'slots' | 'exit' | 'exit-settings' | 'restart' | 'quit' | 'drop-vault'
>('');
/** Vault index awaiting drop confirmation, or -1. */
export const pendingVaultDrop = signal(-1);
/** The open game's slot bank; the launcher uses the rules picked for its next game instead. */
export const playingSandbox = signal(false);
export const activeSlotSandbox = computed(() => (menuOpen.value ? !!rulesChoice.value.dayCycle : playingSandbox.value));
type SlotMetas = readonly (SaveMeta | undefined)[];
export const campaignSlots = signal<SlotMetas>([]);
export const sandboxSlots = signal<SlotMetas>([]);
export const slotList = computed(() => (activeSlotSandbox.value ? sandboxSlots : campaignSlots).value);
export const canContinue = computed(() => slotList.value.some(Boolean));
/** null while playing; true / false once the end screen shows */
export const endResult = signal<boolean | null>(null);
/** The finished run's score, and whether it is a new best for its map + difficulty (present.ts, at game over). */
export const endScore = signal<{ score: number; fresh: boolean } | null>(null);
/** Bumped when a best score is stored, so the lobby re-reads it. */
export const bestRev = signal(0);
export const bossShown = signal(false);
/** boss hit points / max (boss-view.ts writes it every frame; the bar re-renders only when it changes) */
export const bossHp = signal(1);
/** A great drop's announcement: its name, look ('q3' purple, 'q4' orange, 'set') and optional header label. */
export const lootBanner = signal<{ id: number; name: string; look: string; flash: boolean; label?: string } | null>(
  null,
);
/** chosen difficulty (wave size multiplier), shared by the menu and the end screen (persisted in PREFS.lobbyDiff) */
export const difficulty = signal(PREFS.lobbyDiff);
/** Updates launcher difficulty and persists it to localStorage prefs. */
export function setDifficulty(v: number): void {
  difficulty.value = v;
  setPref('lobbyDiff', v);
}
/** map picked in the launcher (persisted in PREFS.lobbyMap; defaults to large 256 + off-centre random spawn) */
export const mapChoice = signal<MapSpec>({ ...PREFS.lobbyMap });
/** Updates launcher map selection and persists it to localStorage prefs. */
export function setMapChoice(next: MapSpec): void {
  mapChoice.value = next;
  setPref('lobbyMap', next);
  if (next.start === undefined) setPref('lobbyCustom', next);
}
/** customizable ARK-style match rules picked in the launcher (persisted in PREFS.rules) */
const selectedRules = signal<GameRules>({ ...PREFS.rules });
export const rulesChoice = computed(() => campaignRules(selectedRules.value, difficulty.value));
/** Updates the launcher's custom rules and saves them to localStorage prefs. */
export function setRulesChoice(next: GameRules): void {
  let r = difficulty.value === HELL.v ? { ...next, waves: selectedRules.value.waves } : next;
  if (next.endless || (selectedRules.value.endless && next.horde === 'full'))
    r = { ...r, horde: selectedRules.value.horde };
  selectedRules.value = r;
  setPref('rules', r);
}
/** a new game's map is being laid out and built: the start buttons say so */
export const starting = signal(false);
/** the build menu is open: the build keys pick a building instead of recalling a control group */
export const buildMenu = signal<boolean | 'blueprint'>(false);
export const buildTab = signal<BuildTab>(FAVORITES_TAB);
/** Cycles the build menu category forward (+1) or backward (-1), wrapping around the map's tabs. */
export function stepBuildTab(dir: -1 | 1): BuildTab {
  buildTab.value = nextBuildTab(buildTab.value, dir, buildTabs(hasWorks(), hasCollege()));
  return buildTab.value;
}
export function visibleBuildings(): readonly BuildChoice[] {
  const tab = buildTab.value;
  return tab === FAVORITES_TAB ? PREFS.buildFavorites : BUILD_GROUPS[tab];
}
/** The hero's inventory slot picked up to move (right click), or -1. */
export const heldItem = signal(-1);
/** What waits for a target click: a point order, or a hero skill aimed at a point. */
export type Aim = PointOrder | SkillKey;
/** an order or skill waiting for its target: the next left click gives it, right click or Esc drops it */
export const aim = signal<Aim | null>(null);
/** Open talent tier and optional unconfirmed choice, local to the selected hero. */
export const pendingTalent = signal<{ tier: number; pick?: number } | null>(null);
/** A forge action waiting for an inventory slot click (hero-card.ts forge buttons), or ''. */
export type ForgeAct = 'autoGear' | '' | 'salvage' | 'gearUp' | 'blood' | 'promote' | 'reroll' | 'socket' | 'devour';
export const forgeMode = signal<ForgeAct>('');
/** Which non-modal inventory drawer is open above #inv (mutually exclusive with forgeMode and with each other). */
export type HeroDrawer = '' | 'ready' | 'materials' | 'wish';
export const heroDrawer = signal<HeroDrawer>('');
/** box select rectangle in screen px while dragging, else null */
export const selBox = signal<{ x: number; y: number; w: number; h: number } | null>(null);

/** A message: cls '' | 'good' | 'warn' | 'bad'; x, z: where it happened (an attack alert), t: game time it was said. */
export type Msg = { id: number; text: string; cls: string; t: number; x?: number; z?: number };
let msgId = 0;

/** The last HUD.msgLogMax messages, oldest first once read with logAt; a ring whose slots are reused. Bumped on
 *  each add (and clear): the log panel reads it. Messages stay here after their toast is gone. */
const ring: Msg[] = [];
let ringHead = 0;
export const msgLogVersion = signal(0);
export const deputyOpen = signal(false);
export const msgLogOpen = signal(false);

export function msgLogSize(): number {
  return ring.length;
}
/** The nth logged message, 0 = oldest. */
export function logAt(n: number): Msg {
  return ring[(ringHead + n) % ring.length];
}
export function msgLogClear(): void {
  ring.length = 0;
  ringHead = 0;
  msgLogVersion.value++;
}

function logMsg(m: Msg): void {
  if (ring.length < HUD.msgLogMax) ring.push(m);
  else {
    ring[ringHead] = m;
    ringHead = (ringHead + 1) % HUD.msgLogMax;
  }
  msgLogVersion.value++;
}

/** A short message: logged (with `at`, a world position the log can jump the camera to) and toasted. Plain messages
 *  are muted in #test mode. */
export function msg(text: string, cls = '', at?: { x: number; z: number }): void {
  if (TEST && !cls) return;
  logMsg({ id: msgId++, text, cls, t: G.time, x: at?.x, z: at?.z });
  toast(text, cls);
}

/** What a tip line says, for its colour: base stat, affix, set (on: piece carried / bonus active), legendary or
 *  special effect, socket, flavour (how it works, price, controls). */
/** cost / need: a cost the hero can pay / can't pay yet (red). */
export type TipLineKind = 'stat' | 'affix' | 'set' | 'legend' | 'socket' | 'cost' | 'need' | 'flavour';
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
 *  the compare block against carried gear of the same kind. Built by gear-text.ts, drawn by tooltip.tsx. */
export interface ItemTip {
  title: string;
  look: string;
  icon: IconProps;
  sub: string;
  lines: readonly TipLine[];
  /** gear in play: the power it adds to the hero */
  power?: number;
  /** what it is weighed against: that item's name, stat changes and the hero's power change */
  vs: { name: string; rows: readonly TipDelta[]; gain?: number } | null;
}

/** A plain tip: title with its key cap, a kind line (coloured by `tone`), cost row, missing requirement (red),
 *  description lines, label / value rows (`good`: green value, `bad`: red) and one footer fact. */
export interface RichTip {
  title: string;
  hotkey?: string;
  sub?: { text: string; tone?: 'buff' | 'debuff' | 'aura' };
  cost?: Cost;
  poor?: boolean;
  statsFirst?: boolean;
  need?: string;
  lines?: readonly string[];
  rows?: readonly { k: string; v: string; good?: boolean; bad?: boolean }[];
  foot?: string;
}
/** rich or item: what it shows; anchor: show by this rect; null: the caller moves it with moveTip every frame.
 *  Shown and placed by hud/tooltip.tsx. */
/** live / liveItem: read again on every HUD refresh while shown (liveItem null hides the tip). */
export type TipState = {
  live?: () => RichTip;
  rich?: RichTip;
  item?: ItemTip;
  liveItem?: () => ItemTip | null;
  anchor: DOMRect | null;
};
export const tip = signal<TipState | null>(null);
