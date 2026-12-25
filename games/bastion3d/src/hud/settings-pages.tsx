// Settings tabs built from prefs: 画面, 界面, 操控 and 游戏. Every tab is groups of rows (settings-widgets.tsx).
import type { JSX } from 'preact';
import { heroPilot } from '../ai/control-state.ts';
import { applyGfxLive, applyZoomTarget } from '../app/engine-bridge.ts';
import { hintsReset } from '../app/hints.ts';
import { PREFS, type Prefs, setPref } from '../app/prefs.ts';
import { applyVoiceLang, Snd } from '../audio/sound.ts';
import { LOOT as LOOT_RULES } from '../data/loot.ts';
import { PALETTE_MODES, PALETTE_VARS } from '../data/palette.ts';
import { QUALITY } from '../data/quality.ts';
import { CAM_SPEEDS, GFX, HP_BARS, MOUSE_SENS, UI_SCALES, VOLUMES, WEATHER_DENSITY } from '../data/settings.ts';
import { currentLang, LANG_NAMES, LANGS, type Lang, saveLang, t } from '../i18n/t.ts';
import { pal } from '../render/palette.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { fullscreenOn, toggleFullscreen } from './fullscreen.ts';
import { BackupButtons } from './settings-backup.tsx';
import { CameraHeights } from './settings-camera.tsx';
import { ActionRow, CheckRow, PickRow, PrefCheck, SetGroup } from './settings-widgets.tsx';
import { refresh, SESSION, tick } from './state.ts';
import { applyZoom } from './ui-zoom.ts';

const LANG_ROWS = LANGS.map((key) => ({ key, name: LANG_NAMES[key] }));
const LOOT = QUALITY.map((q, i) => ({
  key: i,
  name: i === 0 ? t`全部` : `${q.short}${i < QUALITY.length - 1 ? '+' : ''}`,
}));
const AUTO = [
  { key: -1, name: t`关闭` },
  ...QUALITY.slice(0, LOOT_RULES.autoMax + 1).map((q, i) => ({ key: i, name: i ? t`${q.short}及以下` : t`白装` })),
];

/** Text is built once per page load, so a new language saves and reloads (only offered outside a match). */
function switchLang(l: Lang): void {
  if (l === currentLang() || !saveLang(l)) return;
  const u = new URL(location.href);
  if (!u.searchParams.has('lang')) {
    location.reload();
    return;
  }
  u.searchParams.delete('lang');
  location.replace(u.href);
}

/** Applies the colour-vision palette pref to the HUD's palette variables on :root (the canvas views read pal()). */
export function applyPalette(): void {
  const p = pal();
  for (const [role, v] of Object.entries(PALETTE_VARS)) {
    document.documentElement.style.setProperty(v, p[role as keyof typeof PALETTE_VARS]);
  }
}

/** Puts every pref in force: after a backup was read in, or a page went back to its defaults. */
export function applyPrefs(): void {
  applyZoom();
  applyPalette();
  applyGfxLive(PREFS.gfx);
  applyZoomTarget(PREFS.camDefault);
  for (const v of VOLUMES) Snd.setVolume(v.bus, PREFS[v.pref]);
  void applyVoiceLang(PREFS.voiceLang);
  refresh();
}

const pref =
  <K extends keyof Prefs>(k: K, fn?: (v: Prefs[K]) => void) =>
  (v: Prefs[K]): void => {
    setPref(k, v);
    fn?.(v);
  };
export const setAutoPref = pref('pickupSalvage', (v) => {
  if (SESSION.started && !G.over) command({ t: 'lootAuto', q: v });
});

export function GfxTab(): JSX.Element {
  // reading fullscreenOn (a signal) makes @preact/signals skip this tab when only its parent re-renders: read tick too
  void tick.value;
  return (
    <>
      <SetGroup title={t`显示`}>
        <PickRow
          name="gfx"
          label={t`画质`}
          tip={t`自动：按帧率自动调整分辨率、阴影与植被细节；其他档位固定不变`}
          rows={GFX}
          now={PREFS.gfx}
          set={pref('gfx', applyGfxLive)}
        />
        <CheckRow label={t`全屏`} act="fullscreen" on={fullscreenOn.value} set={() => void toggleFullscreen()} />
        <PickRow
          name="palette"
          label={t`色盲配色`}
          tip={t`改变小地图敌我点、血条、警报和物品品质的颜色，立即生效`}
          rows={PALETTE_MODES}
          now={PREFS.palette}
          set={pref('palette', applyPalette)}
        />
      </SetGroup>
      <SetGroup title={t`特效`}>
        <PickRow
          name="weatherDensity"
          label={t`雨雪密度`}
          rows={WEATHER_DENSITY}
          now={PREFS.weatherDensity}
          set={pref('weatherDensity')}
        />
        <PrefCheck name="gearGlow" label={t`装备光效`} tip={t`强化武器、铠甲与头盔的光效`} />
        <PrefCheck name="shake" label={t`镜头震动`} tip={t`重击、建筑倒塌与大招时触发`} />
      </SetGroup>
    </>
  );
}

export function UiTab(): JSX.Element {
  return (
    <>
      <SetGroup title={t`通用`}>
        {SESSION.started ? null : (
          <PickRow name="lang" label={t`语言`} rows={LANG_ROWS} now={currentLang()} set={switchLang} />
        )}
        <PickRow
          name="uiScale"
          label={t`界面缩放`}
          rows={UI_SCALES}
          now={PREFS.uiScale}
          set={pref('uiScale', applyZoom)}
        />
        <PrefCheck name="hints" label={t`新手事件提示`} tip={t`首次触发新机制时在右下角简短提示`} />
        <ActionRow label={t`重置新手提示`} tip={t`重新启用首次触发事件时的引导提示`}>
          <button type="button" class="bev" data-act="reset-hints" onClick={hintsReset}>
            {t`重置`}
          </button>
        </ActionRow>
      </SetGroup>
      <SetGroup title={t`战场显示`}>
        <PickRow name="hpBars" label={t`血条`} rows={HP_BARS} now={PREFS.hpBars} set={pref('hpBars')} />
        <PickRow
          name="lootMin"
          label={t`掉落显示`}
          tip={t`低于所选品质的掉落完全隐藏：光柱、宝石、名字和小地图点都不显示，也点不到；按住 Alt 临时全部显示`}
          rows={LOOT}
          now={PREFS.lootMin}
          set={pref('lootMin')}
        />
        <PrefCheck name="dmgText" label={t`普通伤害数字`} tip={t`战场显示白字伤害与闪避飘字`} />
        <PrefCheck name="critText" label={t`暴击伤害数字`} tip={t`高亮放大显示红色暴击数字`} />
      </SetGroup>
    </>
  );
}

export function ControlTab(): JSX.Element {
  return (
    <>
      <SetGroup title={t`镜头`}>
        <PickRow
          name="camSpeed"
          label={t`镜头速度`}
          tip={t`影响按键、屏幕边缘平移和滚轮缩放速度`}
          rows={CAM_SPEEDS}
          now={PREFS.camSpeed}
          set={pref('camSpeed')}
        />
        <CameraHeights />
      </SetGroup>
      <SetGroup title={t`鼠标`}>
        <PickRow
          name="mouseSens"
          label={t`鼠标灵敏度`}
          tip={t`调节「鼠标锁定在窗口内」时的虚拟光标移速，以及中键拖拽旋转灵敏度`}
          rows={MOUSE_SENS}
          now={PREFS.mouseSens}
          set={pref('mouseSens')}
        />
        <PrefCheck name="lockMouse" label={t`鼠标锁定在窗口内`} tip={t`点战场锁光标，适合全屏滚屏（Esc 解锁）`} />
      </SetGroup>
    </>
  );
}

export function GameTab(): JSX.Element {
  return (
    <>
      <SetGroup title={t`战局`}>
        <PrefCheck name="pauseOnBlur" label={t`切走窗口自动暂停`} tip={t`离开页面时自动冻结战局进度`} />
        <PickRow
          name="pickupSalvage"
          label={t`拾取即分解`}
          tip={t`手动或自动拾取时，分解所选品质及以下的装备。保护锁定、铭刻中和特殊装备。与英雄自动设置同步，新开局沿用`}
          rows={AUTO}
          now={SESSION.started ? G.loot.auto : PREFS.pickupSalvage}
          set={setAutoPref}
        />
        {SESSION.started && !SESSION.replay && !G.over && (
          <CheckRow
            label={t`托管时替我选`}
            tip={t`代选天赋，L4 可代选英雄`}
            act="pilotChoose"
            on={heroPilot().choose}
            set={(choose) => command({ t: 'heroPilot', choose })}
          />
        )}
      </SetGroup>
      <SetGroup title={t`数据`}>
        <ActionRow label={t`设置与传承备份`}>
          <BackupButtons onImported={applyPrefs} />
        </ActionRow>
      </SetGroup>
    </>
  );
}
