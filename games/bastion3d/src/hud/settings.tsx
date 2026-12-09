// Unified settings pane (inside the game menu): six tabs — 画面, 界面, 声音, 按键, 操作, 机制 — in structured cards.
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { toggleFullscreen } from '../capture.ts';
import { PALETTE_MODES, PALETTE_VARS } from '../data/palette.ts';
import { QUALITY } from '../data/quality.ts';
import { CAM_SPEEDS, GFX, HP_BARS, UI_SCALES, VOLUME_STEP, VOLUMES, WEATHER_DENSITY } from '../data/settings.ts';
import { hintsReset } from '../hints.ts';
import { pal } from '../palette.ts';
import { PREFS, type Prefs, setPref } from '../prefs.ts';
import { setGfx } from '../render.ts';
import { Snd } from '../sound.ts';
import { toggleSound } from './actions.ts';
import { BackupButtons } from './settings-backup.tsx';
import { HelpTab, RulesTab } from './settings-info.tsx';
import { KeyList, stopKeyWait } from './settings-keys.tsx';
import { pressed, refresh, tick } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

const TABS = [
  ['gfx', '画面'],
  ['ui', '界面'],
  ['sound', '声音'],
  ['keys', '按键'],
  ['help', '操作'],
  ['rules', '机制'],
] as const;
type Tab = (typeof TABS)[number][0];
const tab = signal<Tab>('gfx');

const GFX_SWITCHES: readonly [keyof Prefs, string, string][] = [
  ['shake', '镜头震动', '重击、建筑倒塌与终极技能时触发画面震动'],
  ['dmgText', '普通伤害数字', '白字伤害与闪避飘字'],
  ['critText', '暴击伤害数字', '大红字暴击飘字'],
];
const UI_SWITCHES: readonly [keyof Prefs, string, string][] = [
  ['lockMouse', '鼠标锁定在窗口内', '点战场锁定光标，Esc 解锁；适合全屏边缘滚屏'],
  ['pauseOnBlur', '切走窗口自动暂停', '切回页面后按暂停键继续'],
  ['hints', '新手事件提示', '首次遇到新情况时在右下角弹出说明'],
];
const LOOT = QUALITY.map((q, i) => ({
  key: i,
  name: i === 0 ? '全部' : `${q.name[0]}${i < QUALITY.length - 1 ? '+' : ''}`,
}));

function Pick<T extends string | number>(p: {
  name: keyof Prefs;
  label: string;
  tip?: string;
  rows: readonly { key: T; name: string }[];
  now: T;
  set: (v: T) => void;
}): JSX.Element {
  const tip = p.tip;
  return (
    <fieldset class="pick" aria-label={p.label} {...(tip ? tipHandlers(tipOf(p.label, undefined, () => [tip])) : {})}>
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

function SwitchList({ rows }: { rows: readonly [keyof Prefs, string, string][] }): JSX.Element {
  return (
    <div class="switch-list">
      {rows.map(([k, label, tip]) => (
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
          <span>{label}</span>
        </label>
      ))}
    </div>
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

function applyImported(): void {
  applyUiScale();
  applyPalette();
  setGfx(PREFS.gfx);
  for (const v of VOLUMES) Snd.setVolume(v.bus, PREFS[v.pref]);
  refresh();
}

function setGfxPref(v: Prefs['gfx']): void {
  setPref('gfx', v);
  setGfx(v);
}
function setPalettePref(v: Prefs['palette']): void {
  setPref('palette', v);
  applyPalette();
}
function setScalePref(v: Prefs['uiScale']): void {
  setPref('uiScale', v);
  applyUiScale();
}

function GfxTab(): JSX.Element {
  return (
    <div class="set-cols">
      <section class="set-card">
        <h4>渲染与显示</h4>
        <Pick
          name="gfx"
          label="画质"
          tip="自动：按帧率自动调整分辨率、阴影与植被细节；其他档位固定不变"
          rows={GFX}
          now={PREFS.gfx}
          set={setGfxPref}
        />
        <Pick
          name="weatherDensity"
          label="雨雪密度"
          rows={WEATHER_DENSITY}
          now={PREFS.weatherDensity}
          set={(v) => setPref('weatherDensity', v)}
        />
        <Pick name="hpBars" label="血条" rows={HP_BARS} now={PREFS.hpBars} set={(v) => setPref('hpBars', v)} />
        <Pick
          name="palette"
          label="色盲配色"
          tip="改变小地图敌我点、血条、警报和物品品质的颜色，立即生效"
          rows={PALETTE_MODES}
          now={PREFS.palette}
          set={setPalettePref}
        />
        <Pick
          name="lootMin"
          label="掉落光柱"
          tip="低于所选品质的掉落不显示光柱（白、绿、蓝、紫、橙从低到高）"
          rows={LOOT}
          now={PREFS.lootMin}
          set={(v) => setPref('lootMin', v)}
        />
      </section>
      <section class="set-card">
        <h4>画面特效与窗口</h4>
        <SwitchList rows={GFX_SWITCHES} />
        <div class="action-row">
          <button type="button" class="bev" data-act="fullscreen" onClick={() => void toggleFullscreen()}>
            全屏 / 退出全屏
          </button>
        </div>
      </section>
    </div>
  );
}

function UiTab(): JSX.Element {
  return (
    <div class="set-cols">
      <section class="set-card">
        <h4>操控与缩放</h4>
        <Pick name="uiScale" label="界面缩放" rows={UI_SCALES} now={PREFS.uiScale} set={setScalePref} />
        <Pick
          name="camSpeed"
          label="镜头速度"
          tip="影响按键、屏幕边缘平移和滚轮缩放速度；触屏拖动与缩放始终跟手"
          rows={CAM_SPEEDS}
          now={PREFS.camSpeed}
          set={(v) => setPref('camSpeed', v)}
        />
        <SwitchList rows={UI_SWITCHES} />
      </section>
      <section class="set-card">
        <h4>提示与数据备份</h4>
        <p class="note">备份包含全部设置、最佳成绩与传承存档（碎片、仓库、天赋、图鉴、成就），导入会覆盖当前数据。</p>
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
      </section>
    </div>
  );
}

function SoundTab(): JSX.Element {
  return (
    <section class="set-card sound-card">
      <div class="card-head">
        <h4>音频与声道</h4>
        <button
          type="button"
          class="bev"
          aria-pressed={pressed(Snd.on)}
          onClick={() => {
            toggleSound();
            refresh();
          }}
        >
          总开关：{Snd.on ? '开' : '关'}
        </button>
      </div>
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
    </section>
  );
}

const PANES: Record<Tab, () => JSX.Element> = {
  gfx: GfxTab,
  ui: UiTab,
  sound: SoundTab,
  keys: KeyList,
  help: HelpTab,
  rules: RulesTab,
};

/** The six-tab settings panel rendered inside the fixed-size game menu sheet. */
export function SettingsPane(): JSX.Element {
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
              stopKeyWait();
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
