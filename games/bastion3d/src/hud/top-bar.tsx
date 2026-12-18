// Top bar: resource strip (gold, wood, population, zombies, kills), hanging wave plaque, speed and sound.
import type { JSX } from 'preact';
import { playerDeputy } from '../ai/control-state.ts';
import { speedFlash } from '../app/speed.ts';
import { Snd } from '../audio/sound.ts';
import { finalBossDown, inHell } from '../boss/hell.ts';
import { BLD } from '../buildings/buildings.ts';
import { ECO_TICK, WAVE_DEF } from '../data/game.ts';
import { NIGHT } from '../data/night.ts';
import { FULL_SPEEDS, GAME_SPEEDS, WATCH } from '../data/settings.ts';
import { IN_COUNT, ledgerSpan, RS, RUN, recentFlow } from '../meta/run-stats.ts';
import { spectating, watchToggle } from '../render/spectator.ts';
import { siteIncome } from '../scenario/sites.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { popUsed } from '../units/units.ts';
import { ZS } from '../zombies/zombies.ts';
import { callWave, focusGame, setSpeed, toggleSound } from './actions.ts';
import { resFlash } from './deny.ts';
import { DeputyBar } from './deputy-bar.tsx';
import { mmss } from './format.ts';
import { fullscreenOn, toggleFullscreen } from './fullscreen.ts';
import { openGameMenu } from './game-menu.tsx';
import { hotkey } from './hotkeys.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { breakdown, earnedLines, type IncomeSource, incomeLines } from './income.ts';
import { MsgLogButton } from './msg-log.tsx';
import { pressed, SESSION, tick } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';
import { waveTipLines } from './wave-tip.ts';
import { WeatherBadge } from './weather-badge.tsx';

/** Tip lines of the gold / wood chip: income by building kind, total, last-minute actual. */
function incomeTip(res: 'gold' | 'wood'): string[] {
  const sources: IncomeSource[] = BLD.filter((b) => b.f === HUMAN && b.alive && b.done).map((b) => ({
    key: b.def.key,
    name: b.def.name,
    gold: b.st.ig ?? b.def.ig ?? 0,
    wood: (b.st.iw ?? b.def.iw ?? 0) + (b.def.key === 'saw' ? b.woodRate : 0),
  }));
  sources.push({ key: 'site', name: '据点', ...siteIncome() });
  const by = breakdown(sources, ECO_TICK);
  for (const row of by.rows) row[res] *= G.rules.incomeMul;
  by[res] = (G.income[HUMAN][res] * 60) / ECO_TICK;
  const at = res === 'gold' ? RS.goldBy : RS.woodBy;
  return [
    ...incomeLines(by, res, ledgerSpan(), recentFlow(res, 'in'), recentFlow(res, 'out')),
    ...earnedLines(res, RUN.subarray(at, at + IN_COUNT)),
  ];
}

/** Label, value and alarm state of the wave plaque. */
function waveChip(): { label: string; value: string; alarm: boolean } {
  if (!G.founded) return { label: '自由选址', value: '建基地', alarm: false };
  const waves = G.rules.waves;
  if (G.wave < waves) {
    const left = G.nextWave - G.time;
    return {
      label: G.wave + 1 >= waves ? '最终波' : `第 ${G.wave + 1} 波`,
      value: mmss(Math.ceil(left)),
      alarm: left <= WAVE_DEF.warnBefore,
    };
  }
  if (inHell() && G.bossDead && !finalBossDown()) return { label: '最终首领', value: '天父', alarm: true };
  return {
    label: G.bossDead ? '残余尸潮' : '最终波',
    value: G.bossDead ? String(G.waveLeft || 0) : '尸王',
    alarm: !G.bossDead,
  };
}

const then = (f: () => void) => () => {
  f();
  focusGame();
};

/** One resource on the strip: icon, amount, income. */
function Res(p: {
  id?: string;
  icon: IconName;
  label: string;
  value: string | number;
  inc?: number;
  flash?: number;
  lines?: () => readonly string[];
}): JSX.Element {
  // a new key remounts the counter, which replays the blink
  return (
    <div
      key={p.flash}
      class={p.flash ? 'res res-short' : 'res'}
      id={p.id}
      {...tipHandlers(tipOf(p.label, undefined, p.lines))}
    >
      <Icon name={p.icon} />
      <b class="num">{p.value}</b>
      {p.inc !== undefined && <small class="num">+{p.inc}</small>}
    </div>
  );
}

function Resources(): JSX.Element {
  return (
    <div class="strip frame resbar">
      <Res
        id="c-gold"
        icon="gold"
        label={`金币 · 每 ${ECO_TICK} 秒`}
        value={Math.floor(wallet(HUMAN).gold)}
        inc={G.income[HUMAN].gold}
        flash={resFlash.gold}
        lines={() => incomeTip('gold')}
      />
      <Res
        id="c-wood"
        icon="wood"
        label={`木材 · 每 ${ECO_TICK} 秒`}
        value={Math.floor(wallet(HUMAN).wood)}
        inc={G.income[HUMAN].wood}
        flash={resFlash.wood}
        lines={() => incomeTip('wood')}
      />
      <Res id="c-pop" icon="pop" label="人口 / 上限" value={`${popUsed(HUMAN)}/${G.popCap[HUMAN]}`} />
      <Res icon="zombie" label="存活僵尸" value={ZS.live} />
      <Res icon="kills" label="击杀" value={G.kills} />
      <WeatherBadge />
    </div>
  );
}

const PHASE_TIP = `夜晚僵尸移速 ×${NIGHT.spd}、伤害 ×${NIGHT.dmg}，士兵和塔的索敌范围 ×${NIGHT.sight}`;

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
        {...tipHandlers(tipOf(G.night ? '夜晚' : '白天', undefined, () => [PHASE_TIP]))}
      >
        {G.night ? '夜晚' : '白天'}
      </small>
    </div>
  );
}

/** Always-available early-wave trigger hanging cleanly below the central wave plaque. */
function CallWaveTab(): JSX.Element | null {
  if (!G.founded || G.over || SESSION.replay || G.wave >= G.rules.waves) return null;
  const left = Math.max(0, G.nextWave - G.time);
  return (
    <button
      type="button"
      id="b-call-wave"
      class="bev call-wave-tab"
      data-act="callWave"
      onClick={then(callWave)}
      {...tipHandlers(
        tipOf('提前来袭', hotkey('callWave'), () => [`立即召唤下一波尸潮（剩余 ${mmss(Math.ceil(left))}）`]),
      )}
    >
      <Icon name="callWave" />
      <span>提前来袭</span>
    </button>
  );
}

function Controls(): JSX.Element {
  // reading a signal (fullscreenOn) makes @preact/signals skip this component when only its parent re-renders; the
  // speed and sound marks read plain state, so it follows the HUD refresh itself
  tick.value;
  return (
    <div class="strip frame ctl">
      <fieldset class="speed" aria-label="速度">
        <button
          type="button"
          class="bev ctl-icon"
          aria-label="暂停"
          {...tipHandlers(tipOf('暂停', hotkey('pause')))}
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
            {...tipHandlers(tipOf('调速', `${hotkey('speedDown')} / ${hotkey('speedUp')}`))}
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
        aria-label="观战镜头"
        data-act="spectate"
        aria-pressed={pressed(spectating.value)}
        {...tipHandlers(tipOf('观战镜头', hotkey('spectate'), () => ['自动转向战况激烈处，移动镜头退出']))}
        onClick={then(watchToggle)}
      >
        <Icon name="control:watch" />
      </button>
      <button
        type="button"
        class="tbtn bev ctl-icon"
        aria-label="声音"
        {...tipHandlers(tipOf(Snd.on ? '关闭声音' : '开启声音'))}
        aria-pressed={pressed(Snd.on)}
        onClick={then(toggleSound)}
      >
        <Icon name={Snd.on ? 'control:sound' : 'control:mute'} />
      </button>
      <button
        type="button"
        class="tbtn bev ctl-icon"
        aria-label={fullscreenOn.value ? '退出全屏' : '全屏显示'}
        id="b-fullscreen"
        aria-pressed={pressed(fullscreenOn.value)}
        {...tipHandlers(tipOf(fullscreenOn.value ? '退出全屏' : '全屏显示', 'F11 / Alt+Enter'))}
        onClick={then(() => void toggleFullscreen())}
      >
        <Icon name="control:full" />
      </button>
      <MsgLogButton />
      <button
        type="button"
        class="tbtn bev"
        data-act="menu"
        {...tipHandlers(tipOf('游戏菜单', 'Esc'))}
        onClick={openGameMenu}
      >
        菜单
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
