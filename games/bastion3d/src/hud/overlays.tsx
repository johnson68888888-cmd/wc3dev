// Small HUD pieces: boss bar, streak frenzy badge, loot banner, box select rectangle.
import type { JSX } from 'preact';
import { BOSS } from '../boss/boss-state.ts';
import { place, quickFoundBase, startPlace } from '../buildings/place.ts';
import { FATHER, HELL_FATHER } from '../data/father.ts';
import { STREAK_SHOW, STREAK_TIERS, STREAK_WINDOW } from '../data/streak.ts';
import { t } from '../i18n/t.ts';
import { G } from '../sim/game-state.ts';
import { focusGame } from './actions.ts';
import { bossTip, fatherShown, kingHp, riseIn } from './boss-meter.ts';
import { Icon } from './icons/icon.tsx';
import { bossHp, bossShown, lootBanner, SESSION, selBox, tick } from './state.ts';
import { tipHandlers } from './tooltip.tsx';

const BOSS_PHASE_LABEL = ['', t`一阶段`, t`二阶段 · 血怒冲锋`, t`三阶段 · 灭世狂暴`] as const;

function kingLabel(): string {
  return BOSS.phase > 1 ? t`尸王 · ${BOSS_PHASE_LABEL[BOSS.phase] ?? ''}` : t`尸王`;
}
function bossLabel(): string {
  if (!fatherShown.value) return kingLabel();
  if (riseIn.value) return t`${FATHER.name}降临 · ${riseIn.value} 秒`;
  return bossHp.value <= HELL_FATHER.furyAt ? t`${FATHER.name} · 狂怒` : t`地狱终战 · ${FATHER.name}`;
}

export function BossBar(): JSX.Element {
  void tick.value;
  return (
    <div id="bossbar" class="hud" hidden={!bossShown.value}>
      {fatherShown.value && kingHp.value >= 0 && (
        <div class="other-boss">
          <span>{kingLabel()}</span>
          <div class="bar">
            <div class="fill" style={{ width: `${100 * kingHp.value}%` }} />
          </div>
        </div>
      )}
      <div class="boss-head">
        <span data-boss-portrait="" {...tipHandlers(() => ({ live: bossTip }))}>
          <Icon name={fatherShown.value ? 'foe:father' : 'foe:king'} frame="enemy" />
        </span>
        <div class="name">{bossLabel()}</div>
      </div>
      <div class="bar">
        <div class="fill" style={{ width: `${(100 * bossHp.value).toFixed(1)}%` }} />
      </div>
    </div>
  );
}

/** Top prompt bar while the player scouts the map and picks their starting Command Centre location. */
export function FoundBaseBanner(): JSX.Element | null {
  void tick.value;
  if (!SESSION.started || G.founded || G.over || SESSION.replay) return null;
  return (
    <section id="found-banner" class="hud frame" aria-label={t`选择基地位置`}>
      <div class="fb-main">
        <div class="fb-title">{t`选择基地落点 · 建造指挥中心`}</div>
        <div class="fb-sub">
          {t`全图已展开视野：左键点击任意平地或高地落址（自动清理周边树木）· 方向键 / 小地图浏览 · 水边可建渔港码头`}
        </div>
      </div>
      <div class="fb-acts">
        {place.key !== 'cc' && (
          <button
            type="button"
            class="bev"
            onClick={() => {
              startPlace('cc');
              focusGame();
            }}
          >
            {t`放置指挥中心`}
          </button>
        )}
        <button
          type="button"
          class="bev fb-go"
          onClick={() => {
            quickFoundBase();
            focusGame();
          }}
        >
          {t`推荐位置直接开局`}
        </button>
      </div>
    </section>
  );
}

/** Live kill-streak frenzy badge (top-right) when rapid kills reach STREAK_SHOW. */
export function StreakBadge(): JSX.Element | null {
  void tick.value;
  if (G.over || G.streak < STREAK_SHOW || G.streakT <= 0) return null;
  const tier = G.streakTier >= 0 ? STREAK_TIERS[G.streakTier] : null;
  const pct = Math.min(100, (G.streakT / STREAK_WINDOW) * 100);
  return (
    <div id="streak-badge" class="hud" aria-live="polite">
      <div class="st-num">{t`${G.streak} 连杀`}</div>
      <div class="st-tier">{tier ? t`${tier.name} · 伤害 +${Math.round(tier.dmgMul * 100)}%` : t`连杀蓄势中`}</div>
      <div class="st-bar">
        <i style={{ width: `${pct.toFixed(0)}%` }} />
      </div>
    </div>
  );
}

/** A great drop: its name across the screen, and a flash in its colour (skipped when one flashed just before). */
export function LootBanner(): JSX.Element | null {
  const b = lootBanner.value;
  if (!b) return null;
  return (
    <>
      {b.flash && <div key={`f${b.id}`} id="loot-flash" class={b.look} />}
      <div key={b.id} id="loot-banner" class={`hud ${b.look}`} onAnimationEnd={() => (lootBanner.value = null)}>
        <small>{b.label ?? (b.look === 'set' ? t`套装` : b.look === 'q4' ? t`传奇掉落` : t`史诗掉落`)}</small>
        {b.name}
      </div>
    </>
  );
}

export function SelBox(): JSX.Element | null {
  const b = selBox.value;
  // Preact 11 adds no 'px' to numbers
  return b && <div id="box" style={{ left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` }} />;
}
