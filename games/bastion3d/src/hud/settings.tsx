// Settings in four tabs (top bar 设置 popover, game menu page): graphics, interface, volumes, keys.
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { input } from '../camera.ts';
import { PALETTE_MODES, PALETTE_VARS } from '../data/palette.ts';
import { QUALITY } from '../data/quality.ts';
import { CAM_SPEEDS, GFX, HP_BARS, UI_SCALES, VOLUME_STEP, VOLUMES, WEATHER_DENSITY } from '../data/settings.ts';
import { hintsReset } from '../hints.ts';
import { pal } from '../palette.ts';
import { PREFS, type Prefs, setPref } from '../prefs.ts';
import { setGfx } from '../render.ts';
import { Snd } from '../sound.ts';
import { BackupButtons } from './settings-backup.tsx';
import { KeyList, stopKeyWait } from './settings-keys.tsx';
import { pressed, refresh, tick } from './state.ts';
import { hideTip, tipHandlers, tipOf } from './tooltip.tsx';

const TABS = [
  ['gfx', '画面'],
  ['ui', '界面'],
  ['sound', '声音'],
  ['keys', '按键'],
] as const;
type Tab = (typeof TABS)[number][0];
const tab = signal<Tab>('gfx');
/** The top bar popover is open: its pane renders (and follows the HUD tick) only then. */
const prefsOpen = signal(false);

/** Checkbox prefs: key, short label, hover detail. */
const SWITCHES: readonly [keyof Prefs, string, string][] = [
  ['lockMouse', '鼠标锁定在窗口内', '点战场锁定光标，Esc 解锁；适合全屏边缘滚屏'],
  ['shake', '镜头震动', '重击、建筑倒塌与终极技能时触发画面震动'],
  ['pauseOnBlur', '切走窗口自动暂停', '切回页面后按暂停键继续'],
  ['dmgText', '普通伤害数字', '白字伤害与闪避飘字'],
  ['critText', '暴击伤害数字', '大红字暴击飘字'],
  ['hints', '新手事件提示', '首次遇到新情况时在右下角弹出说明'],
];
/** 掉落光柱 choices: the lowest grade that still gets a beam ('蓝+': blue and better). */
const LOOT = QUALITY.map((q, i) => ({
  key: i,
  name: i === 0 ? '全部' : `${q.name[0]}${i < QUALITY.length - 1 ? '+' : ''}`,
}));

/** One row of exclusive choices (lobby `.pick` look); `data-pref="name:value"` for tests. */
function Pick<T extends string | number>(p: {
  name: keyof Prefs;
  label: string;
  tip?: string;
  rows: readonly { key: T; name: string }[];
  now: T;
  set: (v: T) => void;
}): JSX.Element {
  return (
    <fieldset
      class="pick"
      aria-label={p.label}
      {...(p.tip ? tipHandlers(tipOf(p.label, undefined, () => [p.tip as string])) : {})}
    >
      <legend>{p.label}</legend>
      {p.rows.map((r) => (
        <button
          type="button"
          class="bev"
          key={r.key}
          data-pref={`${p.name}:${r.key}`}
          aria-pressed={pressed(p.now === r.key)}
          onClick={() => {
            p.set(r.key);
            refresh();
          }}
        >
          {r.name}
        </button>
      ))}
    </fieldset>
  );
}

function GfxTab(): JSX.Element {
  return (
    <>
      <Pick
        name="gfx"
        label="画质"
        rows={GFX}
        now={PREFS.gfx}
        set={(v) => {
          setPref('gfx', v);
          setGfx(v);
        }}
      />
      <p class="note">自动：按帧率自动调整分辨率和阴影、植被细节。其他档位固定不变。</p>
    </>
  );
}

/** Applies the HUD scale pref: `--ui-scale` on :root zooms #hud (style/base.css). */
export function applyUiScale(): void {
  document.documentElement.style.setProperty('--ui-scale', String(PREFS.uiScale));
}

/** Applies the colour-vision palette pref to the HUD's palette variables on :root (the canvas views read pal()). */
export function applyPalette(): void {
  const p = pal();
  for (const [role, v] of Object.entries(PALETTE_VARS)) {
    document.documentElement.style.setProperty(v, p[role as keyof typeof PALETTE_VARS]);
  }
}

/** Makes an imported backup's prefs take effect without a reload. */
function applyImported(): void {
  applyUiScale();
  applyPalette();
  setGfx(PREFS.gfx);
  for (const v of VOLUMES) Snd.setVolume(v.bus, PREFS[v.pref]);
  refresh();
}

function UiSwitches(): JSX.Element {
  return (
    <div class="ui-col">
      <h4>显示与操作开关</h4>
      <div class="switch-grid">
        {SWITCHES.map(([k, label, tip]) => (
          <label key={k} {...tipHandlers(tipOf(label, undefined, () => [tip]))}>
            <input
              type="checkbox"
              data-pref={k}
              checked={PREFS[k] as boolean}
              onChange={(e) => {
                setPref(k, e.currentTarget.checked);
                refresh();
              }}
            />
            {label}
          </label>
        ))}
      </div>
      <h4>提示与备份</h4>
      <div class="action-row">
        <button
          type="button"
          class="bev"
          data-act="reset-hints"
          {...tipHandlers(tipOf('重置提示', undefined, () => ['重新启用所有首次遇到新情况的新手提示']))}
          onClick={hintsReset}
        >
          重置提示
        </button>
        <BackupButtons onImported={applyImported} />
      </div>
    </div>
  );
}

function UiTab(): JSX.Element {
  return (
    <div class="ui-grid">
      <div class="ui-col">
        <Pick
          name="uiScale"
          label="界面缩放"
          rows={UI_SCALES}
          now={PREFS.uiScale}
          set={(v) => {
            setPref('uiScale', v);
            applyUiScale();
          }}
        />
        <Pick
          name="camSpeed"
          label="镜头速度"
          tip="影响按键、屏幕边缘平移和滚轮缩放速度；触屏拖动与缩放始终跟手"
          rows={CAM_SPEEDS}
          now={PREFS.camSpeed}
          set={(v) => setPref('camSpeed', v)}
        />
        <Pick name="hpBars" label="血条" rows={HP_BARS} now={PREFS.hpBars} set={(v) => setPref('hpBars', v)} />
        <Pick
          name="weatherDensity"
          label="雨雪密度"
          rows={WEATHER_DENSITY}
          now={PREFS.weatherDensity}
          set={(v) => setPref('weatherDensity', v)}
        />
        <Pick
          name="palette"
          label="色盲配色"
          tip="改变小地图敌我点、血条、警报和物品品质的颜色，立即生效"
          rows={PALETTE_MODES}
          now={PREFS.palette}
          set={(v) => {
            setPref('palette', v);
            applyPalette();
          }}
        />
        <Pick
          name="lootMin"
          label="掉落光柱"
          tip="低于所选品质的掉落不显示光柱（白、绿、蓝、紫、橙从低到高）"
          rows={LOOT}
          now={PREFS.lootMin}
          set={(v) => setPref('lootMin', v)}
        />
      </div>
      <UiSwitches />
    </div>
  );
}

function SoundTab(): JSX.Element {
  return (
    <>
      <div class="vol-grid">
        {VOLUMES.map((v) => (
          <label key={v.bus} class="vol" {...tipHandlers(tipOf(v.name, undefined, () => [v.tip]))}>
            <span>{v.name}</span>
            <input
              type="range"
              min={0}
              max={1}
              step={VOLUME_STEP}
              value={PREFS[v.pref]}
              data-pref={v.pref}
              onInput={(e) => {
                const x = Number(e.currentTarget.value);
                setPref(v.pref, x);
                Snd.setVolume(v.bus, x);
                refresh();
              }}
            />
            <b class="num">{Math.round(PREFS[v.pref] * 100)}</b>
          </label>
        ))}
      </div>
      <p class="note">声音开关在顶栏「声音」按钮；悬停滑块可查看说明。</p>
    </>
  );
}

const PANES: Record<Tab, () => JSX.Element> = { gfx: GfxTab, ui: UiTab, sound: SoundTab, keys: KeyList };

/** The tabs and the open tab's pane: the top bar popover and the game menu's settings page. */
export function SettingsPane(): JSX.Element {
  // a component that reads a signal re-renders only on its own signals (signals' shouldComponentUpdate), so read
  // the HUD tick too: a choice changes PREFS, then refresh() bumps the tick
  tick.value;
  const Pane = PANES[tab.value];
  return (
    <>
      <div class="tabs" role="tablist">
        {TABS.map(([k, name]) => (
          <button
            type="button"
            role="tab"
            class="bev"
            key={k}
            data-tab={k}
            aria-selected={pressed(tab.value === k)}
            onClick={() => {
              tab.value = k;
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div class="pane" role="tabpanel">
        <Pane />
      </div>
    </>
  );
}

function onToggle(e: ToggleEvent): void {
  const open = e.newState === 'open';
  prefsOpen.value = open;
  if (open) {
    hideTip();
    input.unlock();
  }
  stopKeyWait();
}

export function Settings(): JSX.Element {
  const open = prefsOpen.value;
  return (
    <>
      <button type="button" class="tbtn bev" popovertarget="prefs" id="prefs-btn">
        设置
      </button>
      <div id="prefs" popover="auto" class="prefs frame" onToggle={onToggle}>
        {open && <SettingsPane />}
      </div>
    </>
  );
}
