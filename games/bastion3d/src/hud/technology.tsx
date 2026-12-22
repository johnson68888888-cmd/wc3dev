// Single entry on the console. The tree stays live while the city researches independent lines.
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { legionCheck } from '../buildings/armoury.ts';
import { BLD } from '../buildings/buildings.ts';
import { jobName, researchAt, researchProgress } from '../buildings/research-state.ts';
import { BDEF, type Cost } from '../data/buildings.ts';
import { LEGION } from '../data/forge.ts';
import { isProject } from '../data/studies.ts';
import { t } from '../i18n/t.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { reasonText } from '../sim/reason.ts';
import { report } from './actions.ts';
import { hotkey } from './hotkeys.ts';
import { Icon } from './icons/icon.tsx';
import { pressed, SESSION, technology, tick } from './state.ts';
import { lab, type NodeQuote, treeRows } from './study-tree.ts';
import { hideTip, tipHandlers, tipOf } from './tooltip.tsx';

function toggle() {
  hideTip();
  technology.value = !technology.value;
}
const freeLine = (key: string) => isProject(key) && !G.research.some((j) => j.key === key);
const isLab = (key: string) => key === 'cc' || key === 'barracks';
function idleLines() {
  const idle = new Map<string, number>();
  for (const b of BLD) {
    if (!b.alive || !b.done || b.f !== HUMAN) continue;
    const key = b.def.key;
    if (key !== 'barracks' && !isProject(key)) continue;
    if (isLab(key)) {
      if (!researchAt(b.id)) idle.set(b.def.name, (idle.get(b.def.name) ?? 0) + 1);
    }
    if (freeLine(key)) idle.set(t`${b.def.name}升级`, 1);
  }
  return idle;
}
function progress() {
  const idle = idleLines();
  const lines: string[] = [];
  for (const j of G.research)
    lines.push(t`${BLD[j.id].def.name}　${jobName(j)}　${Math.floor(researchProgress(j) * 100)}%`);
  for (const [name, total] of idle) lines.push(t`${name + (total > 1 ? ` ×${total}` : '')}　空闲`);
  return lines;
}
export function Technology(): JSX.Element | null {
  void tick.value;
  if (SESSION.replay || !SESSION.started) return null;
  const fraction = G.research.reduce((v, j) => Math.max(v, researchProgress(j)), 0);
  return (
    <button
      type="button"
      id="technology"
      aria-label={t`科技 ${hotkey('technology')}`}
      aria-expanded={technology.value}
      style={{ '--study': `${fraction}turn` }}
      onClick={toggle}
      {...tipHandlers(tipOf(t`科技`, hotkey('technology'), progress))}
    >
      <Icon name="study:orb" />
    </button>
  );
}
// Keep the dialog outside the bottom console's stacking context, above the F1 hero dock.
export function TechnologyOverlay(): JSX.Element | null {
  return technology.value && SESSION.started && !SESSION.replay ? <Page /> : null;
}
function state(n: NodeQuote): string {
  if (n.done) return t`已研发`;
  if (n.lost) return t`已选另一专精`;
  if (n.job) return t`研发中 ${Math.floor(researchProgress(n.job) * 100)}%`;
  return n.need;
}
function appearance(n: NodeQuote, reason: string): string {
  if (n.done) return 'done';
  if (n.lost) return 'lost';
  if (n.job) return 'working';
  if (!reason) return 'ready';
  return reasonText('noRes') === reason ? 'poor' : 'locked';
}
function Node({ n, chosen, pick }: { n: NodeQuote; chosen: boolean; pick: (id: string) => void }) {
  const reason = state(n);
  const look = appearance(n, reason);
  return (
    <button
      type="button"
      data-study={n.id}
      data-look={look}
      aria-pressed={pressed(chosen)}
      {...tipHandlers(() => ({ rich: { title: n.name, lines: [n.effect, reason].filter(Boolean), cost: n.cost } }))}
      onClick={() => {
        hideTip();
        pick(n.id);
      }}
    >
      <span class="study-tile">
        <Icon name={n.icon} />
        {n.job && <i style={{ height: `${(1 - researchProgress(n.job)) * 100}%` }} />}
        {look === 'locked' && <b />}
        {n.done && <strong>✓</strong>}
      </span>
      <span>{n.name}</span>
    </button>
  );
}
const RES_NAME = { gold: t`金币`, wood: t`木材` } as const;
function Price({ cost }: { cost: Cost }) {
  const have = wallet(HUMAN);
  return (
    <span class="tech-price">
      {(['gold', 'wood'] as const).map((k) => (
        <span
          key={k}
          class={have[k] < cost[k] ? 'short' : ''}
          {...tipHandlers(tipOf(RES_NAME[k], undefined, () => [t`现有 ${Math.floor(have[k])}`]))}
        >
          <Icon name={k} />
          {cost[k]}
        </span>
      ))}
    </span>
  );
}
function Details({ n }: { n: NodeQuote }) {
  const job = n.job;
  const cmd = job ? { t: 'cancelResearch' as const, id: job.id, key: job.key } : n.cmd;
  const block = !job && (n.done || n.lost || n.need || !cmd);
  return (
    <aside class="well">
      <div class="study-heading">
        <Icon name={n.icon} />
        <div>
          <strong>{n.name}</strong>
          <small>{BDEF[n.source].name}</small>
        </div>
      </div>
      <div class="study-effect">
        {n.effect
          .split(/[\uff0c\u3002]|[,.](?:\s|$)/)
          .filter(Boolean)
          .map((line) => (
            <p key={line}>{line}</p>
          ))}
      </div>
      <footer>
        {job && <progress value={researchProgress(job)} max={1} />}
        {!n.done && !n.lost && n.cost && (
          <div>
            <Price cost={n.cost} />
            {'\u3000'}
            {job ? Math.ceil(job.end - G.time) : n.seconds} {t`秒`}
          </div>
        )}
        <button
          type="button"
          id="study-start"
          class="btn"
          aria-disabled={block ? 'true' : undefined}
          onClick={() => !block && cmd && report(command(cmd))}
        >
          {job ? t`取消研发` : block ? state(n) : n.cmd?.t === 'legion' ? t`锻造` : t`研发`}
        </button>
        {job && <small>{t`${state(n)} · 取消返还全部资源`}</small>}
      </footer>
    </aside>
  );
}
function Smelt() {
  const b = lab('barracks');
  const cmd = b && { t: 'smelt' as const, id: b.id, mat: 'scrap' as const };
  return (
    <div class="study-forge">
      <strong>{t`军团锻造`}</strong>
      <span>{t`锻造值　${G.legion.points}`}</span>
      <button
        type="button"
        class="btn"
        aria-disabled={!cmd || legionCheck(cmd) ? 'true' : undefined}
        onClick={() => cmd && !legionCheck(cmd) && report(command(cmd))}
        {...tipHandlers(
          tipOf(t`熔炼`, undefined, () => [t`铁料 ${G.mats.scrap}，每 ${LEGION.batch.scrap} 份换 1 点锻造值`]),
        )}
      >
        {t`熔炼 ${LEGION.batch.scrap} → 1`}
      </button>
    </div>
  );
}
function Origin({ source, i, city }: { source: NodeQuote['source']; i: number; city: boolean }) {
  if (!city && i === 3) return <Smelt />;
  if (i === 0 || (city && i >= 2))
    return (
      <div
        class="study-origin"
        {...tipHandlers(tipOf(BDEF[source].name, undefined, () => [t`这一行的科技在这座建筑里研发，需要它已建成`]))}
      >
        <Icon name={source} />
        {BDEF[source].name}
      </div>
    );
  return <span />;
}
function Page() {
  void tick.value;
  const [city, tab] = useState(false);
  const [id, pick] = useState('');
  const rows = treeRows(city);
  const selected = rows.flat().find((n) => n.id === id) ?? rows[0][0];
  return (
    <section class="hud frame" id="tech-page" role="dialog" aria-label={t`科技`}>
      <header>
        <strong>{t`科技`}</strong>
        {[false, true].map((c) => (
          <button
            type="button"
            key={String(c)}
            id={c ? 'city-tab' : 'army-tab'}
            aria-pressed={pressed(city === c)}
            onClick={() => {
              tab(c);
              pick('');
              hideTip();
            }}
          >
            {c ? t`城池` : t`军队`}
          </button>
        ))}
        <Price cost={wallet(HUMAN)} />
        <button type="button" class="btn" onClick={toggle}>
          {t`收起`} <kbd class="cap">Esc</kbd>
        </button>
      </header>
      <div class={city ? 'study-grid city' : 'study-grid army'}>
        {rows.map((row, i) => {
          const source = row[0].source;

          const branches = i === 0 || (!city && i === 1);
          const node = (n: NodeQuote) => <Node key={n.id} n={n} chosen={selected.id === n.id} pick={pick} />;
          return (
            <div key={row[0].id} class={`study-row line${i}`}>
              <Origin source={source} i={i} city={city} />
              {branches ? (
                <>
                  {node(row[0])}
                  {node(row[1])}
                  <div class="study-pair">
                    {node(row[2])}
                    <span>{t`或`}</span>
                    {node(row[3])}
                  </div>
                  {node(row[4])}
                </>
              ) : (
                row.map(node)
              )}
            </div>
          );
        })}
      </div>
      <Details n={selected} />
    </section>
  );
}
