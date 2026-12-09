// Unified settings pane (inside the fixed-size game menu): six icon-headed tabs with WC3 toggle switches & cards.
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { toggleFullscreen } from '../capture.ts';
import { PALETTE_MODES, PALETTE_VARS } from '../data/palette.ts';
import { QUALITY } from '../data/quality.ts';
import { CAM_SPEEDS, GFX, HP_BARS, MOUSE_SENS, UI_SCALES, VOLUMES, WEATHER_DENSITY } from '../data/settings.ts';
import { applyGfxLive } from '../engine-bridge.ts';
import { hintsReset } from '../hints.ts';
import { pal } from '../palette.ts';
import { PREFS, type Prefs, setPref } from '../prefs.ts';
import { Snd } from '../sound.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { BackupButtons } from './settings-backup.tsx';
import { HelpTab, RulesTab } from './settings-info.tsx';
import { KeyList, stopKeyWait } from './settings-keys.tsx';
import { SoundTab } from './settings-sound.tsx';
import { pressed, refresh, tick } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

const TABS: readonly [Tab, string, IconName][] = [
  ['gfx', '画面', 'brazier'],
  ['ui', '界面', 'lookout'],
  ['sound', '声音', 'callWave'],
  ['keys', '按键', 'attack'],
  ['help', '操作', 'allsol'],
  ['rules', '机制', 'hold'],
];
type Tab = 'gfx' | 'ui' | 'sound' | 'keys' | 'help' | 'rules';
const tab = signal<Tab>('gfx');

interface SwitchItem {
  key: keyof Prefs;
  label: string;
  sub: string;
}
const GFX_SWITCHES: readonly SwitchItem[] = [
  { key: 'shake', label: '镜头震动', sub: '重击、建筑倒塌与大招时触发' },
  { key: 'dmgText', label: '普通伤害数字', sub: '战场显示白字伤害与闪避飘字' },
  { key: 'critText', label: '暴击伤害数字', sub: '高亮放大显示红色暴击数字' },
];
const UI_SWITCHES: readonly SwitchItem[] = [
  { key: 'lockMouse', label: '鼠标锁定在窗口内', sub: '点战场锁光标，适合全屏滚屏（Esc 解锁）' },
  { key: 'pauseOnBlur', label: '切走窗口自动暂停', sub: '离开页面时自动冻结战局进度' },
  { key: 'hints', label: '新手事件提示', sub: '首次触发新机制时在右下角简短提示' },
];
const BACKUP_TAGS: readonly [IconName, string][] = [
  ['stat:sight', '偏好设置'],
  ['stat:crit', '最佳战绩'],
  ['stat:stone', '传承与图鉴'],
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

function SwitchList({ rows }: { rows: readonly SwitchItem[] }): JSX.Element {
  return (
    <div class="switch-list">
      {rows.map((r) => (
        <label key={r.key} class="toggle-row">
          <span class="toggle-copy">
            <b>{r.label}</b>
            <small>{r.sub}</small>
          </span>
          <input
            type="checkbox"
            class="toggle"
            data-pref={r.key}
            checked={PREFS[r.key] as boolean}
            onChange={(e) => {
              setPref(r.key, e.currentTarget.checked);
              refresh();
            }}
          />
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
  applyGfxLive(PREFS.gfx);
  for (const v of VOLUMES) Snd.setVolume(v.bus, PREFS[v.pref]);
  refresh();
}

const setGfxPref = (v: Prefs['gfx']): void => {
  setPref('gfx', v);
  applyGfxLive(v);
};
const setPalettePref = (v: Prefs['palette']): void => {
  setPref('palette', v);
  applyPalette();
};
const setScalePref = (v: Prefs['uiScale']): void => {
  setPref('uiScale', v);
  applyUiScale();
};

function GfxTab(): JSX.Element {
  return (
    <div class="set-cols">
      <section class="set-card">
        <h4>
          <Icon name="stat:flame" />
          <span>渲染与显示</span>
        </h4>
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
        <p class="note">悬停选项可查看说明，所有画面调整实时生效。</p>
      </section>
      <section class="set-card">
        <h4>
          <Icon name="stat:crit" />
          <span>画面特效与窗口</span>
        </h4>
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
        <h4>
          <Icon name="stat:sight" />
          <span>操控与缩放</span>
        </h4>
        <Pick name="uiScale" label="界面缩放" rows={UI_SCALES} now={PREFS.uiScale} set={setScalePref} />
        <Pick
          name="camSpeed"
          label="镜头速度"
          tip="影响按键、屏幕边缘平移和滚轮缩放速度；触屏拖动与缩放始终跟手"
          rows={CAM_SPEEDS}
          now={PREFS.camSpeed}
          set={(v) => setPref('camSpeed', v)}
        />
        <Pick
          name="mouseSens"
          label="鼠标灵敏度"
          tip="调节「鼠标锁定在窗口内」时的虚拟光标移速，以及中键拖拽旋转灵敏度"
          rows={MOUSE_SENS}
          now={PREFS.mouseSens}
          set={(v) => setPref('mouseSens', v)}
        />
        <SwitchList rows={UI_SWITCHES} />
      </section>
      <section class="set-card">
        <h4>
          <Icon name="stat:mats" />
          <span>提示与数据备份</span>
        </h4>
        <div class="backup-tags">
          {BACKUP_TAGS.map(([icon, name]) => (
            <span key={name} class="btag">
              <Icon name={icon} />
              <span>{name}</span>
            </span>
          ))}
        </div>
        <p class="note">导出为单个 JSON 文件；导入会覆盖当前全部本机数据与传承进度。</p>
        <div class="action-row">
          <BackupButtons onImported={applyImported} />
        </div>
        <div class="card-sep" />
        <div class="hint-row">
          <span class="toggle-copy">
            <b>重置新手提示</b>
            <small>重新启用首次触发事件时的引导提示</small>
          </span>
          <button type="button" class="bev" data-act="reset-hints" onClick={hintsReset}>
            重置提示
          </button>
        </div>
      </section>
    </div>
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
        {TABS.map(([k, name, icon]) => (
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
            <Icon name={icon} />
            <span>{name}</span>
          </button>
        ))}
      </div>
      <div class="pane" role="tabpanel">
        <Pane />
      </div>
    </>
  );
}
