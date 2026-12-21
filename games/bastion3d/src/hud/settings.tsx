// Unified settings pane (inside the fixed-size game menu): six icon-headed tabs with WC3 toggle switches & cards.
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { heroPilot } from '../ai/control-state.ts';
import { applyGfxLive, applyZoomTarget } from '../app/engine-bridge.ts';
import { hintsReset } from '../app/hints.ts';
import { PREFS, type Prefs, setPref } from '../app/prefs.ts';
import { Snd } from '../audio/sound.ts';
import { LOOT as LOOT_RULES } from '../data/loot.ts';
import { PALETTE_MODES, PALETTE_VARS } from '../data/palette.ts';
import { QUALITY } from '../data/quality.ts';
import { CAM_SPEEDS, GFX, HP_BARS, MOUSE_SENS, UI_SCALES, VOLUMES, WEATHER_DENSITY } from '../data/settings.ts';
import { currentLang, LANG_NAMES, LANGS, type Lang, saveLang, t } from '../i18n/t.ts';
import { pal } from '../render/palette.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { fullscreenOn, toggleFullscreen } from './fullscreen.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { BackupButtons } from './settings-backup.tsx';
import { CameraHeights } from './settings-camera.tsx';
import { HelpTab, RulesTab } from './settings-info.tsx';
import { KeyList, stopKeyWait } from './settings-keys.tsx';
import { SoundTab } from './settings-sound.tsx';
import { Pick, type SwitchItem, SwitchList } from './settings-widgets.tsx';
import { gameMenu, pressed, refresh, SESSION, tick } from './state.ts';
import { applyZoom } from './ui-zoom.ts';

const TABS: readonly [Tab, string, IconName][] = [
  ['gfx', t`画面`, 'brazier'],
  ['ui', t`界面`, 'lookout'],
  ['sound', t`声音`, 'callWave'],
  ['keys', t`按键`, 'attack'],
  ['help', t`操作`, 'allsol'],
  ['rules', t`机制`, 'hold'],
];
type Tab = 'gfx' | 'ui' | 'sound' | 'keys' | 'help' | 'rules';
const tab = signal<Tab>('gfx');
const LANG_ROWS = LANGS.map((key) => ({ key, name: LANG_NAMES[key] }));

/** Text is built once per page load, so a new language saves and reloads (only offered outside a match). */
function switchLang(l: Lang): void {
  if (l !== currentLang() && saveLang(l)) location.reload();
}

/** Opens the settings sheet directly on a specific tab (e.g. 'keys' from the launcher guide). */
export function openSettingsTab(next: Tab): void {
  stopKeyWait();
  tab.value = next;
  gameMenu.value = 'settings';
}

const GFX_SWITCHES: readonly SwitchItem[] = [
  { key: 'gearGlow', label: t`装备光效`, sub: t`强化武器、铠甲与头盔的光效` },
  { key: 'shake', label: t`镜头震动`, sub: t`重击、建筑倒塌与大招时触发` },
  { key: 'dmgText', label: t`普通伤害数字`, sub: t`战场显示白字伤害与闪避飘字` },
  { key: 'critText', label: t`暴击伤害数字`, sub: t`高亮放大显示红色暴击数字` },
];
const UI_SWITCHES: readonly SwitchItem[] = [
  { key: 'lockMouse', label: t`鼠标锁定在窗口内`, sub: t`点战场锁光标，适合全屏滚屏（Esc 解锁）` },
  { key: 'pauseOnBlur', label: t`切走窗口自动暂停`, sub: t`离开页面时自动冻结战局进度` },
  { key: 'hints', label: t`新手事件提示`, sub: t`首次触发新机制时在右下角简短提示` },
];
const BACKUP_TAGS: readonly [IconName, string][] = [
  ['stat:sight', t`偏好设置`],
  ['stat:crit', t`最佳战绩`],
  ['stat:stone', t`传承与图鉴`],
];
const LOOT = QUALITY.map((q, i) => ({
  key: i,
  name: i === 0 ? t`全部` : `${q.short}${i < QUALITY.length - 1 ? '+' : ''}`,
}));

const AUTO = [
  { key: -1, name: t`关闭` },
  ...QUALITY.slice(0, LOOT_RULES.autoMax + 1).map((q, i) => ({ key: i, name: i ? t`${q.short}及以下` : t`白装` })),
];

/** Applies the colour-vision palette pref to the HUD's palette variables on :root (the canvas views read pal()). */
export function applyPalette(): void {
  const p = pal();
  for (const [role, v] of Object.entries(PALETTE_VARS)) {
    document.documentElement.style.setProperty(v, p[role as keyof typeof PALETTE_VARS]);
  }
}

function applyImported(): void {
  applyZoom();
  applyPalette();
  applyGfxLive(PREFS.gfx);
  applyZoomTarget(PREFS.camDefault);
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
/** The auto-salvage choice: kept for new games, and set in the game running now (refused during a replay). */
const setAutoPref = (v: number): void => {
  setPref('pickupSalvage', v);
  if (SESSION.started && !G.over) command({ t: 'lootAuto', q: v });
};
const setScalePref = (v: Prefs['uiScale']): void => {
  setPref('uiScale', v);
  applyZoom();
};

function GfxTab(): JSX.Element {
  // reading fullscreenOn (a signal) makes @preact/signals skip this tab when only its parent re-renders: read tick too
  void tick.value;
  return (
    <div class="set-cols">
      <section class="set-card">
        <h4>
          <Icon name="stat:flame" />
          <span>{t`渲染与显示`}</span>
        </h4>
        <Pick
          name="gfx"
          label={t`画质`}
          tip={t`自动：按帧率自动调整分辨率、阴影与植被细节；其他档位固定不变`}
          rows={GFX}
          now={PREFS.gfx}
          set={setGfxPref}
        />
        <Pick
          name="weatherDensity"
          label={t`雨雪密度`}
          rows={WEATHER_DENSITY}
          now={PREFS.weatherDensity}
          set={(v) => setPref('weatherDensity', v)}
        />
        <Pick name="hpBars" label={t`血条`} rows={HP_BARS} now={PREFS.hpBars} set={(v) => setPref('hpBars', v)} />
        <Pick
          name="palette"
          label={t`色盲配色`}
          tip={t`改变小地图敌我点、血条、警报和物品品质的颜色，立即生效`}
          rows={PALETTE_MODES}
          now={PREFS.palette}
          set={setPalettePref}
        />
        <Pick
          name="lootMin"
          label={t`掉落显示`}
          tip={t`低于所选品质的掉落完全隐藏：光柱、宝石、名字和小地图点都不显示，也点不到；按住 Alt 临时全部显示`}
          rows={LOOT}
          now={PREFS.lootMin}
          set={(v) => setPref('lootMin', v)}
        />
        <Pick
          name="pickupSalvage"
          label={t`拾取即分解`}
          tip={t`手动或自动拾取时，分解所选品质及以下的装备。保护锁定、铭刻中和特殊装备。与英雄自动设置同步，新开局沿用`}
          rows={AUTO}
          now={SESSION.started ? G.loot.auto : PREFS.pickupSalvage}
          set={setAutoPref}
        />
      </section>
      <section class="set-card">
        <h4>
          <Icon name="stat:crit" />
          <span>{t`画面特效与窗口`}</span>
        </h4>
        <SwitchList rows={GFX_SWITCHES} />
        <div class="action-row">
          <button type="button" class="bev" data-act="fullscreen" onClick={() => void toggleFullscreen()}>
            {fullscreenOn.value ? t`退出全屏` : t`全屏`}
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
          <span>{t`操控与缩放`}</span>
        </h4>
        {SESSION.started ? null : (
          <Pick name="lang" label={t`语言`} rows={LANG_ROWS} now={currentLang()} set={switchLang} />
        )}
        <Pick name="uiScale" label={t`界面缩放`} rows={UI_SCALES} now={PREFS.uiScale} set={setScalePref} />
        <Pick
          name="camSpeed"
          label={t`镜头速度`}
          tip={t`影响按键、屏幕边缘平移和滚轮缩放速度`}
          rows={CAM_SPEEDS}
          now={PREFS.camSpeed}
          set={(v) => setPref('camSpeed', v)}
        />
        <Pick
          name="mouseSens"
          label={t`鼠标灵敏度`}
          tip={t`调节「鼠标锁定在窗口内」时的虚拟光标移速，以及中键拖拽旋转灵敏度`}
          rows={MOUSE_SENS}
          now={PREFS.mouseSens}
          set={(v) => setPref('mouseSens', v)}
        />
        <CameraHeights />
        <SwitchList rows={UI_SWITCHES} />
      </section>
      <section class="set-card">
        <h4>
          <Icon name="stat:mats" />
          <span>{t`战局与数据备份`}</span>
        </h4>
        {SESSION.started && !SESSION.replay && !G.over && (
          <label class="toggle-row">
            <span class="toggle-copy">
              <b>{t`托管时替我选`}</b>
              <small>{t`代选天赋，L4 可代选英雄`}</small>
            </span>
            <input
              type="checkbox"
              class="toggle"
              data-act="pilotChoose"
              checked={heroPilot().choose}
              onChange={(e) => {
                command({ t: 'heroPilot', choose: e.currentTarget.checked });
                refresh();
              }}
            />
          </label>
        )}
        <div class="backup-tags">
          {BACKUP_TAGS.map(([icon, name]) => (
            <span key={name} class="btag">
              <Icon name={icon} />
              <span>{name}</span>
            </span>
          ))}
        </div>
        <p class="note">{t`导出为单个 JSON 文件；导入会覆盖当前全部本机数据与传承进度。`}</p>
        <div class="action-row">
          <BackupButtons onImported={applyImported} />
        </div>
        <div class="card-sep" />
        <div class="hint-row">
          <span class="toggle-copy">
            <b>{t`重置新手提示`}</b>
            <small>{t`重新启用首次触发事件时的引导提示`}</small>
          </span>
          <button type="button" class="bev" data-act="reset-hints" onClick={hintsReset}>
            {t`重置提示`}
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
