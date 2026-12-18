// Fixed command slots with icons and state badges. Full descriptions and costs live in hover tips.
import type { JSX } from 'preact';
import { cancelPlace, place } from '../buildings/place.ts';
import { BUILD_TABS } from '../data/build-tabs.ts';
import { TECH_DEF, TECH_MAX } from '../data/research.ts';
import { SKILL, type SkillKey } from '../data/skills.ts';
import { G } from '../sim/game-state.ts';
import { focusGame } from './actions.ts';
import { studyEffect } from './armoury-card.ts';
import type { CardCmd } from './card-cmd.ts';
import { cardPage, showingBuildGrid } from './card-pages.ts';
import { CooldownSweep } from './cooldown.tsx';
import { planButtons, planStatus } from './deputy-card.ts';
import { TalentSlot, Upgrade } from './hero-slots.tsx';
import { hotkey, ORDER_KEYS } from './hotkeys.ts';
import { Icon } from './icons/icon.tsx';
import { Act } from './parts.tsx';
import { aim, buildMenu, buildTab, pendingTalent, pressed, refresh, tick } from './state.ts';
import { hideTip, type TipContent, tipHandlers, tipOf } from './tooltip.tsx';

function cmdTip(c: CardCmd): TipContent {
  if (c.liveTip) return { live: c.liveTip };
  if (c.item) return { item: c.item };
  return {
    rich: {
      title: c.name,
      hotkey: c.key,
      cost: c.cost,
      poor: c.poor,
      need: c.need,
      lines: c.tip ? [c.tip] : [],
      ...c.detail,
      statsFirst: !!c.detail,
    },
  };
}

function CardButton({ c }: { c: CardCmd }): JSX.Element {
  const run = (): void => {
    if (c.disabled) return;
    hideTip();
    pendingTalent.value = null;
    c.run();
    focusGame();
    refresh();
  };
  return (
    <Act
      act={c.act}
      {...c.data}
      data-key={c.act === 'place' ? c.icon : undefined}
      aria-disabled={c.disabled ? 'true' : undefined}
      data-state={c.state ?? (c.poor && !c.need ? 'poor' : undefined)}
      aria-pressed={c.on === undefined ? undefined : pressed(c.on)}
      aria-label={c.name}
      data-auto={c.auto === undefined ? undefined : pressed(c.auto)}
      onClick={run}
      onContextMenu={(e) => {
        e.preventDefault();
        if (!c.alt) return;
        c.alt();
        refresh();
      }}
      {...tipHandlers(() => cmdTip(c))}
    >
      {c.key && <span class="k">{c.key}</span>}
      <Icon name={c.icon} />
      {(c.sweep || c.act === 'cast') && (
        <CooldownSweep key={c.icon} left={c.sweep?.left ?? 0} total={c.sweep?.total ?? 0} skill={c.act === 'cast'} />
      )}
      <Marks c={c} />
    </Act>
  );
}

function Marks({ c }: { c: CardCmd }): JSX.Element {
  const r = c.rank;
  return (
    <>
      {c.act === 'passive' && !c.upgrade && <span class="badge">被动</span>}
      {!!c.queued && c.queued > 1 && <span class="badge queue-size">{c.queued}</span>}
      {c.unlock && <span class="ult-unlock">{c.unlock} 级领悟</span>}
      {r && !c.unlock && (
        <span class="pips" aria-hidden="true">
          {Array.from({ length: r.max }, (_, i) => (
            // Each pip is a permanent position, from rank one to the maximum.
            <i key={i} class={i < r.level ? 'lit' : undefined} />
          ))}
        </span>
      )}
      {c.auto !== undefined && (
        <svg class="auto-border" aria-hidden="true">
          {c.auto && (
            <>
              <rect class="rim" width="100%" height="100%" />
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <rect key={i} class="trail" width="100%" height="100%" pathLength="100" style={{ '--step': i }} />
              ))}
            </>
          )}
        </svg>
      )}
    </>
  );
}

function AimHint(): JSX.Element | null {
  const kind = aim.value;
  if (!kind) return null;
  const label = kind in SKILL ? SKILL[kind as SkillKey].name : ORDER_KEYS.find(([k]) => k === kind)?.[1];
  return (
    <div class="aim-hint">
      {label} <kbd class="cap">右键</kbd>
    </div>
  );
}

function KeepBlock({ cmd: c }: { cmd: CardCmd }): JSX.Element {
  const busy = c.sweep;
  const full = !busy && !c.cost;
  return (
    <div class="fort-card">
      <strong>{c.name}</strong>
      <Icon name={c.icon} />
      <span>{full ? '堡垒 · 驻军 8' : c.icon === 'cc' ? '要塞 · 驻军 6 · 解锁迫击炮' : '堡垒 · 驻军 8'}</span>
      {busy && <progress max={busy.total} value={busy.total - busy.left} />}
      {!full && (
        <div>
          <Act
            act={c.act}
            {...c.data}
            aria-disabled={c.disabled}
            {...tipHandlers(() => cmdTip(c))}
            onClick={() => {
              if (!c.disabled) {
                hideTip();
                c.run();
                refresh();
              }
            }}
          >
            {busy ? '取消研发' : `升级主城 ${c.key}`}
          </Act>
        </div>
      )}
      <small data-state={c.poor ? 'poor' : undefined}>
        {busy ? `${Math.ceil(busy.left)} 秒` : c.cost ? `${c.cost.gold} 金　${c.cost.wood} 木` : '已满级'}
      </small>
    </div>
  );
}

function FortCard({ actions }: { actions: CardCmd[] }): JSX.Element {
  const first = actions[0];
  const lv = G.tech.fort;
  const busy = first.sweep;
  const max = lv >= TECH_MAX;
  const choice = actions.length > 1;
  const label = busy ? '研发中' : max ? first.name : choice ? '选择专精' : '';
  return (
    <div class="fort-card">
      <strong>
        {TECH_DEF.fort.name}　{lv} / {TECH_MAX}
      </strong>
      <Icon name={first.icon} />
      <span>{label || studyEffect('fort', lv + 1)}</span>
      {busy && <progress max={busy.total} value={busy.total - busy.left} />}
      {max ? (
        <span>{studyEffect('fort', lv, G.spec.fort)}</span>
      ) : (
        <div>
          {actions.map((c) => (
            <Act
              key={c.name}
              act={c.act}
              {...c.data}
              aria-disabled={c.disabled}
              {...tipHandlers(() => cmdTip(c))}
              onClick={() => {
                if (c.disabled) return;
                hideTip();
                c.run();
                refresh();
              }}
            >
              {busy ? '取消研发' : choice ? c.name : '升级城防'}
            </Act>
          ))}
        </div>
      )}
      <small data-state={first.poor ? 'poor' : undefined}>
        {busy ? `${Math.ceil(busy.left)} 秒` : first.cost ? `${first.cost.gold} 金　${first.cost.wood} 木` : '已满级'}
      </small>
    </div>
  );
}

function BuildTabs(): JSX.Element {
  const key = hotkey('subgroup');
  return (
    <nav class="build-tabs" aria-label="建筑分类">
      {BUILD_TABS.map((tab) => (
        <Act
          key={tab}
          act="buildTab"
          aria-pressed={pressed(buildTab.value === tab)}
          {...tipHandlers(
            tipOf(`${tab}建筑`, key, () => [`点击切换分类，或按 ${key} / Shift+${key} 循环切页（会记住上次分类）`]),
          )}
          onClick={() => {
            if (tab === buildTab.value && (buildMenu.value || place.key)) {
              focusGame();
              return;
            }
            if (place.key) cancelPlace();
            hideTip();
            if (!buildMenu.value) buildMenu.value = true;
            buildTab.value = tab;
            focusGame();
          }}
        >
          {tab}
        </Act>
      ))}
    </nav>
  );
}

function BlueprintBar(): JSX.Element | null {
  if (buildMenu.value !== 'blueprint') return null;
  const [, rec, acc] = planButtons();
  const acts = [rec, acc] as const;
  return (
    <section class="frame blueprint-bar" aria-label="蓝图操作">
      <div class="bp-status">{planStatus()}</div>
      <div class="bp-acts">
        {acts.map((c) => (
          <button
            key={c.act}
            type="button"
            class="bev"
            data-bp={c.act}
            aria-disabled={c.disabled ? 'true' : undefined}
            aria-pressed={c.on ? 'true' : undefined}
            {...tipHandlers(tipOf(c.name, undefined, () => [c.tip ?? '']))}
            onClick={() => {
              if (c.disabled) return;
              hideTip();
              c.run();
              focusGame();
              refresh();
            }}
          >
            {c.name}
          </button>
        ))}
      </div>
    </section>
  );
}

export function CommandCard(): JSX.Element {
  tick.value;
  const building = showingBuildGrid();
  const page = cardPage(building);
  const first = page[0];
  const fort = first && !('tier' in first) && first.data?.['data-tech'] === 'cc';
  return (
    <div class="card-wrap">
      <AimHint />
      <BlueprintBar />
      {building && <BuildTabs />}
      {building && !first && <span class="build-empty">右键其他分类的建筑加入常用</span>}
      <div id="card" class="well" role="toolbar" aria-label="指令">
        {fort ? (
          <>
            <KeepBlock cmd={first} />
            <FortCard actions={page.slice(1).filter((c): c is CardCmd => !!c && !('tier' in c))} />
          </>
        ) : (
          page.map((c, i) => {
            if (!c) return <span key={i} class="slot" />;
            if ('tier' in c) return <TalentSlot key={i} tier={c.tier} />;
            if (!c.rank) return <CardButton key={i} c={c} />;
            return (
              <div key={i} class="skill-slot">
                <CardButton c={c} />
                {c.upgrade && <Upgrade skill={c.upgrade} />}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
