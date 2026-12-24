// Top bar: resource strip (gold, wood, population, zombies, kills), hanging wave plaque, speed and sound.

import type { JSX } from 'preact';
import { playerDeputy } from '../ai/control-state.ts';
import { speedFlash } from '../app/speed.ts';
import { Snd } from '../audio/sound.ts';
import { finalBossDown, inHell } from '../boss/hell.ts';
import { WAVE_DEF } from '../data/game.ts';
import { NIGHT } from '../data/night.ts';
import { waveLimit } from '../data/rules.ts';
import { FULL_SPEEDS, GAME_SPEEDS, WATCH } from '../data/settings.ts';
import { t } from '../i18n/t.ts';
import { spectating, watchToggle } from '../render/spectator.ts';
import { G } from '../sim/game-state.ts';
import { callWave, focusGame, setSpeed, toggleSound } from './actions.ts';
import { chapterChip } from './calamity-watch.ts';
import { DeputyBar } from './deputy-bar.tsx';
import { mmss } from './format.ts';
import { fullscreenOn, toggleFullscreen } from './fullscreen.ts';
import { openGameMenu } from './game-menu.tsx';
import { hotkey } from './hotkeys.ts';
import { Icon } from './icons/icon.tsx';
import { MsgLogButton } from './msg-log.tsx';
import { Resources } from './res-bar.tsx';
import { pressed, SESSION, tick } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';
import { waveTipLines } from './wave-tip.ts';

/** Label, value and alarm state of the wave plaque. */
function waveLabel(waves: number) {
  return G.rules.endless ? t`无尽 ${G.wave + 1} 波` : G.wave + 1 >= waves ? t`最终波` : t`第 ${G.wave + 1} 波`;
}
function waveChip(): { label: string; value: string; alarm: boolean } {
  if (!G.founded) return { label: t`自由选址`, value: t`建基地`, alarm: false };
  const waves = waveLimit(G.rules);
  if (G.wave < waves) {
    const left = G.nextWave - G.time;
    return {
      label: waveLabel(waves),
      value: mmss(Math.ceil(left)),
      alarm: left <= WAVE_DEF.warnBefore,
    };
  }
  const chapter = chapterChip();
  if (chapter) return chapter;
  if (inHell() && G.bossDead && !finalBossDown()) return { label: t`最终首领`, value: t`天父`, alarm: true };
  if (G.siege.ruin !== undefined) {
    if (!G.bossDead) return { label: t`第 ${waves} 波`, value: t`总攻`, alarm: true };
    if (G.spawnQ.length) return { label: t`待入场`, value: String(G.spawnQ.length), alarm: true };
  }
  return {
    label: G.bossDead ? t`残余尸潮` : t`最终波`,
    value: G.bossDead ? String(G.waveLeft || 0) : t`尸王`,
    alarm: !G.bossDead,
  };
}

const then = (f: () => void) => () => {
  f();
  focusGame();
};

const PHASE_TIP = t`夜晚僵尸移速 ×${NIGHT.spd}、伤害 ×${NIGHT.dmg}，士兵和塔的索敌范围 ×${NIGHT.sight}`;

/** The wave plaque hanging from the middle of the top bar. */
function WavePlaque(): JSX.Element {
  const w = waveChip();
  return (
    <div
      class={w.alarm ? 'plaque frame alarm' : 'plaque frame'}
      id="c-wave"
      {...tipHandlers(tipOf(w.label, undefined, () => waveTipLines(G.wave + 1)))}
    >
      <small>{w.label}</small>
      <b class="num">{w.value}</b>
      <small
        id="c-phase"
        class={G.night ? 'phase night' : 'phase'}
        {...tipHandlers(tipOf(G.night ? t`夜晚` : t`白天`, undefined, () => [PHASE_TIP]))}
      >
        {G.night ? t`夜晚` : t`白天`}
      </small>
    </div>
  );
}

/** Always-available early-wave trigger hanging cleanly below the central wave plaque. */
function CallWaveTab(): JSX.Element | null {
  if (!G.founded || G.over || SESSION.replay || G.wave >= waveLimit(G.rules)) return null;
  const left = Math.max(0, G.nextWave - G.time);
  return (
    <button
      type="button"
      id="b-call-wave"
      class="bev call-wave-tab"
      data-act="callWave"
      onClick={then(callWave)}
      {...tipHandlers(
        tipOf(t`提前来袭`, hotkey('callWave'), () => [t`立即召唤下一波尸潮（剩余 ${mmss(Math.ceil(left))}）`]),
      )}
    >
      <Icon name="callWave" />
      <span>{t`提前来袭`}</span>
    </button>
  );
}

function Controls(): JSX.Element {
  // reading a signal (fullscreenOn) makes @preact/signals skip this component when only its parent re-renders; the
  // speed and sound marks read plain state, so it follows the HUD refresh itself
  tick.value;
  return (
    <div class="strip frame ctl">
      <fieldset class="speed" aria-label={t`速度`}>
        <button
          type="button"
          class="bev ctl-icon"
          aria-label={t`暂停`}
          {...tipHandlers(tipOf(t`暂停`, hotkey('pause')))}
          aria-pressed={pressed(SESSION.speed === 0)}
          onClick={then(() => setSpeed(0))}
        >
          <Icon name="control:pause" />
        </button>
        {(playerDeputy().army ? FULL_SPEEDS : GAME_SPEEDS).map((s) => (
          <button
            type="button"
            class={speedFlash.value && SESSION.speed === s && s === WATCH.normal ? 'bev speed-flash' : 'bev'}
            key={s}
            onAnimationEnd={() => {
              if (s === WATCH.normal) speedFlash.value = 0;
            }}
            {...tipHandlers(tipOf(t`调速`, `${hotkey('speedDown')} / ${hotkey('speedUp')}`))}
            aria-pressed={pressed(SESSION.speed === s)}
            onClick={then(() => setSpeed(s))}
          >
            {s}×
          </button>
        ))}
      </fieldset>
      <button
        type="button"
        class="tbtn bev ctl-icon"
        aria-label={t`观战镜头`}
        data-act="spectate"
        aria-pressed={pressed(spectating.value)}
        {...tipHandlers(tipOf(t`观战镜头`, hotkey('spectate'), () => [t`自动转向战况激烈处，移动镜头退出`]))}
        onClick={then(watchToggle)}
      >
        <Icon name="control:watch" />
      </button>
      <button
        type="button"
        class="tbtn bev ctl-icon"
        aria-label={t`声音`}
        {...tipHandlers(tipOf(Snd.on ? t`关闭声音` : t`开启声音`))}
        aria-pressed={pressed(Snd.on)}
        onClick={then(toggleSound)}
      >
        <Icon name={Snd.on ? 'control:sound' : 'control:mute'} />
      </button>
      <button
        type="button"
        class="tbtn bev ctl-icon"
        aria-label={fullscreenOn.value ? t`退出全屏` : t`全屏显示`}
        id="b-fullscreen"
        aria-pressed={pressed(fullscreenOn.value)}
        {...tipHandlers(tipOf(fullscreenOn.value ? t`退出全屏` : t`全屏显示`, 'F11 / Alt+Enter'))}
        onClick={then(() => void toggleFullscreen())}
      >
        <Icon name="control:full" />
      </button>
      <MsgLogButton />
      <button
        type="button"
        class="tbtn bev"
        data-act="menu"
        {...tipHandlers(tipOf(t`游戏菜单`, 'Esc'))}
        onClick={openGameMenu}
      >
        {t`菜单`}
      </button>
    </div>
  );
}

export function TopBar(): JSX.Element {
  tick.value;
  return (
    <div id="top" class="hud">
      <div class="top-left">
        <Resources />
      </div>
      <WavePlaque />
      <CallWaveTab />
      <div class="top-right">
        {G.founded && <DeputyBar />}
        <Controls />
      </div>
    </div>
  );
}
