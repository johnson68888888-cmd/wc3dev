// Warcraft III–style top-left F1 hero portrait dock: shows the hero's icon, F1 keycap, level, skill-point alert,
// live HP, mana and XP bars; click selects the hero, double-click jumps the camera to it (fallen: jumps to the altar).
import type { JSX } from 'preact';
import { heroPilot, playerDeputy } from '../ai/control-state.ts';
import { HERO } from '../data/hero.ts';
import { UDEF } from '../data/units.ts';
import { heroUnit } from '../heroes/hero.ts';
import { skillPoints } from '../heroes/hero-skills.ts';
import { t } from '../i18n/t.ts';
import { sel } from '../input/selection.ts';
import { command } from '../sim/commands.ts';
import { G, heroKindDef } from '../sim/game-state.ts';
import { focusGame, report, selectHero } from './actions.ts';
import { ControlBadge } from './control-ui.tsx';
import { hotkey } from './hotkeys.ts';
import { Icon } from './icons/icon.tsx';
import { pressed, SESSION, tick } from './state.ts';
import { hideTip, tipHandlers, tipOf } from './tooltip.tsx';

function xpRatio(): number {
  const lv = G.hero.level;
  if (lv >= HERO.maxLevel) return 1;
  const from = lv > 1 ? HERO.xpTo[lv - 2] : 0;
  return Math.max(0, Math.min(1, (G.hero.xp - from) / (HERO.xpTo[lv - 1] - from)));
}

function hpTone(f: number): string {
  return f > 0.6 ? 'high' : f > 0.3 ? 'mid' : 'low';
}

function clickDock(): void {
  hideTip();
  selectHero();
  focusGame();
}

function dockLines(h: ReturnType<typeof heroUnit>, pts: number): () => string[] {
  return () =>
    h
      ? [
          t`生命 ${Math.ceil(h.hp)} / ${Math.ceil(h.def.hp)}`,
          t`魔法 ${Math.floor(G.hero.mp)} / ${h.def.mana}`,
          ...(pts > 0 ? [t`可分配技能点 +${pts}（按住 ${hotkey('learnMenu')} 再按技能键）`] : []),
          t`左键选中 · 双击跳转镜头`,
        ]
      : [t`英雄已阵亡，前往英雄祭坛复活`];
}

function togglePilot(): void {
  if (playerDeputy().army) return;
  hideTip();
  report(command({ t: 'heroPilot', on: !heroPilot().on }));
  focusGame();
}

export function HeroDock(): JSX.Element | null {
  tick.value;
  const h = heroUnit();
  if (!h && !G.hero.summoned && (!SESSION.started || !G.founded)) return null;
  const frost = G.hero.kind === 'lichking';
  const wyrm = frost && G.hero.wyrm.left > 0;
  return (
    <div id="hero-dock" class="hud" data-theme={frost ? 'frost' : undefined} data-wyrm={wyrm ? '' : undefined}>
      {(h || G.hero.summoned) && portrait(h)}
      {!SESSION.replay && !G.over && pilotSwitch()}
    </div>
  );
}

function pilotSwitch(): JSX.Element {
  const pilot = heroPilot();
  const locked = !!playerDeputy().army;
  return (
    <button
      type="button"
      class="bev ctl-icon"
      aria-label={t`英雄托管`}
      data-act="heroPilot"
      aria-disabled={locked ? 'true' : undefined}
      aria-pressed={pressed(pilot.on)}
      onClick={togglePilot}
      {...tipHandlers(() => ({
        rich: {
          title: t`英雄托管`,
          need: locked ? t`副官 L4 已全权托管全军与英雄` : undefined,
          lines: [
            t`自动复活、加点、配装、刷野与回防，下令即接管`,
            pilot.choose ? t`代选天赋，只有 L4 可代选英雄` : t`英雄和天赋由你选择`,
          ],
        },
      }))}
    >
      <Icon name="control:pilot" />
    </button>
  );
}

function portrait(h: ReturnType<typeof heroUnit>): JSX.Element {
  const def = UDEF[heroKindDef().unit];
  const hk = hotkey('selectHero');
  const active = !!h && sel.units.has(h);
  const pts = h ? skillPoints() : 0;
  const hpF = h ? Math.max(0, Math.min(1, h.hp / h.def.hp)) : 0;
  const mpF = h?.def.mana ? Math.min(1, Math.max(0, G.hero.mp / h.def.mana)) : 0;
  const cls = active ? 'hero-btn frame active' : h ? 'hero-btn frame' : 'hero-btn frame dead';
  return (
    <button
      type="button"
      class={cls}
      data-act="select-hero"
      aria-label={t`${def.name}（${hk}）`}
      onClick={clickDock}
      {...tipHandlers(tipOf(t`${def.name} · ${G.hero.level} 级`, hk, dockLines(h, pts)))}
    >
      <div class="hd-art">
        <Icon name={def.key} />
        {h?.ai && <ControlBadge kind="hero" />}
        <kbd class="hd-key">{hk}</kbd>
        {pts > 0 && <span class="hd-pts">+{pts}</span>}
        <span class="hd-lv">{G.hero.level}</span>
        {!h && <span class="hd-dead">{t`阵亡`}</span>}
        <div class="hd-bar hd-xp">
          <i class="xp" style={{ width: `${(xpRatio() * 100).toFixed(0)}%` }} />
        </div>
      </div>
      <div class="hd-bars">
        <span class="hud-name">{def.name}</span>
        <div class="hd-bar">
          <i class={`hp ${hpTone(hpF)}`} style={{ width: `${(hpF * 100).toFixed(0)}%` }} />
        </div>
        <div class="hd-bar hd-mp">
          <i style={{ width: `${(mpF * 100).toFixed(0)}%` }} />
        </div>
      </div>
    </button>
  );
}
