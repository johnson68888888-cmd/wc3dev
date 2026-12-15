// @vitest-environment happy-dom
// Ownership is invisible outside scope; the portrait, F1 dock and cached multi-select cells follow ownership.
import { h, render } from 'preact';
import { afterEach, expect, test, vi } from 'vitest';
import { playerDeputy } from '../ai/control-state.ts';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { IDLE_SECONDS, RETURN_TIMES } from '../data/ai.ts';
import { HUD } from '../data/view.ts';
import { AiPanel } from '../dev/ai-panel.tsx';
import { findSpot, freshGame, runSim, withHero } from '../dev/test-fixtures.ts';
import { RANK_ON } from '../fx/present-rank.ts';
import { gameBindings, resetKeys } from '../input/keymap.ts';
import { sel, selClear } from '../input/selection.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { SOL } from '../units/units.ts';
import { controlKey } from './control-ui.tsx';
import { deputyCmds } from './deputy-card.ts';
import { HeroDock } from './hero-dock.tsx';
import { SelPanel } from './sel-panel.tsx';
import { KeyList } from './settings-keys.tsx';
import { logAt, msgLogClear, msgLogSize, refresh, SESSION, tip } from './state.ts';
import { hideTip } from './tooltip.tsx';

vi.mock('../fx/fx-play.ts', () => ({ play: vi.fn() }));
vi.mock('./actions.ts', () => ({ focusGame: () => {}, report: () => {} }));
vi.mock('./garrison-actions.ts', () => ({ unloadOne: () => {}, unloadAll: () => {} }));
vi.mock('../render/camera.ts', () => ({ input: { pointer: {} } }));
vi.mock('./hero-panel.tsx', () => ({ HeroPanel: () => null }));

const root = document.createElement('div');
document.body.append(root);
function show(): void {
  refresh();
  render(h(SelPanel, null), root);
}
const button = () => root.querySelector<HTMLButtonElement>('[data-act="ctl"]');
const badges = () => root.querySelectorAll('.ai-badge');
afterEach(() => {
  render(null, root);
  hideTip();
  vi.useRealTimers();
  selClear();
});

test('switching from L3 to L4 hands soldiers to the deputy and marks the portrait', () => {
  freshGame();
  command({ t: 'deputy', level: 3 });
  deputyCmds()
    .find((c) => c.act === 'deputyLevel')
    ?.run();
  expect(deputyCmds().find((c) => c.act === 'deputyLevel')?.name).toBe('全托管');
  sel.units.add(SOL[0]);
  show();
  expect(badges()).toHaveLength(1);
  expect(button()?.textContent).toContain('接管');
  controlKey(false, false);
  show();
  expect(badges()).toHaveLength(0);
});

test('developer panel reads the last scores without advancing the brains', () => {
  freshGame();
  command({ t: 'deputy', level: 4 });
  runSim(2);
  const hash = stateHash();
  render(h(AiPanel, null), root);
  for (const label of ['白天发展', '驻防', '城建', '英雄', '发展']) expect(root.textContent).toContain(label);
  expect(stateHash()).toBe(hash);
});

test('hero delegation is available and logged before summoning', () => {
  freshGame();
  SESSION.started = true;
  render(h(HeroDock, null), root);
  const toggle = root.querySelector<HTMLButtonElement>('[data-act="heroPilot"]');
  expect(toggle?.getAttribute('aria-pressed')).toBe('false');
  toggle?.click();
  expect(CMD.log.at(-1)?.cmd).toEqual({ t: 'heroPilot', on: true });
  expect(deputyCmds().some((c) => c.act === 'deputyDelay')).toBe(true);
  refresh();
  render(h(HeroDock, null), root);
  expect(toggle?.getAttribute('aria-pressed')).toBe('true');
  SESSION.started = false;
});

test('only the first automatic takeover writes the unit name and count to the message log', () => {
  freshGame();
  playerDeputy().scope = 'all';
  command({ t: 'deputy', on: true });
  const ids = SOL.filter((s) => s.def.key === 'ranger').map((s) => s.id);
  expect(ids.length).toBeGreaterThan(0);
  EV.clear();
  msgLogClear();
  for (let i = 0; i < 2; i++) {
    command({ t: 'halt', kind: 'stop', ids });
    command({ t: 'ctl', ids: 'all', ai: true });
  }
  const showMessage = RANK_ON.find(([kind]) => kind === E.takeover)?.[1];
  for (let i = 0; i < EV.n; i++) {
    if (EV.kind[i] === E.takeover) showMessage?.(EV.x[i], EV.y[i], EV.z[i], EV.v[i], EV.id[i]);
  }
  expect(msgLogSize()).toBe(1);
  expect(logAt(0).text).toBe(`已接管：游侠 ×${ids.length}`);
  msgLogClear();
});

test('the settings page accepts a shifted key press for return-all without changing the selection key', () => {
  render(h(KeyList, null), root);
  const all = root.querySelector<HTMLButtonElement>('[data-group="unit"] [data-key="ctlAll.0"]');
  expect(all?.textContent).toBe('Shift+J');
  all?.click();
  for (const code of ['ShiftLeft', 'Slash']) {
    window.dispatchEvent(new KeyboardEvent('keydown', { code, shiftKey: true }));
  }
  expect(gameBindings().ctlAll).toEqual(['key:Slash']);
  expect(gameBindings().ctl).toEqual(['key:KeyJ']);
  resetKeys();
});

test('the deputy card only offers the delay while on, cycling through all choices with logged commands', () => {
  freshGame();
  const delay = () => deputyCmds().find((c) => c.act === 'deputyDelay');
  expect(delay()).toBeUndefined();
  command({ t: 'deputy', on: true });
  for (const d of [...RETURN_TIMES.slice(1), RETURN_TIMES[0]]) {
    delay()?.run();
    expect(CMD.log.at(-1)?.cmd).toEqual({ t: 'deputy', delay: d });
  }
});

test('building portrait, click, mixed selection, J and Shift+J respect scope and selection', () => {
  freshGame();
  const a = BLD[0];
  const b = placeBuilding('tower', ...findSpot('tower'), true);
  sel.bs.add(a);
  show();
  expect(button()).toBeNull();
  expect(badges()).toHaveLength(0);
  command({ t: 'deputy', on: true });
  show();
  expect(button()?.textContent).toContain('接管');
  expect(badges()[0].textContent).toBe('托');
  button()?.click();
  sel.bs.add(b);
  show();
  expect(button()?.textContent).toContain('交还');
  expect(badges()).toHaveLength(1);
  controlKey(false, false);
  show();
  expect(badges()).toHaveLength(2);
  controlKey(false, false);
  show();
  expect(badges()).toHaveLength(0);
  selClear();
  sel.units.add(SOL[0]);
  show();
  expect(button()).toBeNull();
  controlKey(false, true);
  controlKey(true, false);
  expect([a.ai, b.ai]).toEqual([false, false]);
  controlKey(true, true);
  expect([a.ai, b.ai, SOL[0].ai]).toEqual([true, true, false]);
});

test('group and dock badges show the current idle delay on hover', () => {
  const { hero } = withHero();
  playerDeputy().scope = 'all';
  command({ t: 'deputy', on: true });
  sel.units.add(SOL[0]);
  sel.units.add(hero);
  show();
  expect(badges()).toHaveLength(2);
  vi.useFakeTimers();
  const hover = (): void => {
    badges()[0].dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    vi.advanceTimersByTime(HUD.tipDelayMs);
  };
  hover();
  expect(tip.value?.rich?.lines).toEqual([`下命令即接管，闲置 ${IDLE_SECONDS.soldier} 秒交还`]);
  render(h(HeroDock, null), root);
  hover();
  expect(tip.value?.rich?.lines).toEqual([`下命令即接管，闲置 ${IDLE_SECONDS.hero} 秒交还`]);
  command({ t: 'deputy', delay: 'never' });
  hover();
  expect(tip.value?.rich?.lines).toEqual(['下命令即接管，不自动交还']);
  command({ t: 'halt', kind: 'stop', ids: [hero.id] });
  refresh();
  render(h(HeroDock, null), root);
  expect(badges()).toHaveLength(0);
});
