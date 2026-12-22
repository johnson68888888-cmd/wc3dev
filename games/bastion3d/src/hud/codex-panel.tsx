// Launcher codex card: every legend, set piece and special item, lit once the hero has carried it (codex.ts).

import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { CODEX } from '../data/codex.ts';
import { MUTATION_KEYS, MUTATIONS } from '../data/mutations.ts';
import { t } from '../i18n/t.ts';
import { CODEX_PAGES } from '../meta/codex.ts';
import { legacy } from '../meta/legacy.ts';
import { codexLines } from './codex-text.ts';
import { Icon } from './icons/icon.tsx';
import { tipHandlers, tipOf } from './tooltip.tsx';

export function CodexPanel(): JSX.Element {
  const [siege, setSiege] = useState(false);
  const [mutations, setMutations] = useState(false);
  const rec = legacy.value;
  const seen = new Set(rec.codex);
  const all = CODEX_PAGES.reduce((n, p) => n + p.entries.length, 0);
  const got = CODEX_PAGES.reduce((n, p) => n + p.entries.filter((e) => seen.has(e.id)).length, 0);
  return (
    <section class="lcard well codex">
      <header class="lcard-head">
        <Icon name="stat:sight" />
        <h3>{mutations ? t`变异图鉴` : siege ? t`攻城图鉴` : t`装备图鉴`}</h3>
        <button
          type="button"
          class="bev codex-toggle"
          onClick={() => {
            setMutations(false);
            setSiege(!siege);
          }}
          {...tipHandlers(tipOf(siege ? t`切回装备图鉴` : t`查看攻城与城防图鉴`))}
        >
          {siege ? t`装备` : t`攻城`}
        </button>
        <button
          type="button"
          class="bev codex-toggle"
          onClick={() => {
            setSiege(false);
            setMutations(!mutations);
          }}
          {...tipHandlers(tipOf(mutations ? t`切回装备图鉴` : t`查看尸潮变异图鉴`))}
        >
          {mutations ? t`装备` : t`变异`}
        </button>
        <span class="lcard-sub num">{siege || mutations ? '' : `${got}/${all}`}</span>
      </header>
      <div class="codex-pages">
        {mutations ? (
          <div class="page">
            <b>{t`噩梦 4 项 · 地狱 5 项`}</b>
            <div class="codex-list">
              {MUTATION_KEYS.map((k) => {
                const d = MUTATIONS[k];
                return (
                  <span class="lit" key={k} {...tipHandlers(tipOf(t`${d.essence} 腐肉 · ${d.time} 秒 · ${d.tip}`))}>
                    {d.name}
                  </span>
                );
              })}
            </div>
          </div>
        ) : siege ? (
          <div class="page">
            <b>{t`城防与破城`}</b>
            <div class="codex-list">
              <span class="lit">{t`城门 · 三格石门，我方可过，敌人当墙。三段完好石墙可改造。`}</span>
              <span class="lit">{t`寒霜塔 · 魔法溅射，减速 30%，升级凛冬后减速 40%。`}</span>
              <span class="lit">{t`裂石爆尸 · 接触建筑或死亡时炸伤 2.5 米内的建筑和士兵。`}</span>
            </div>
          </div>
        ) : (
          CODEX_PAGES.map((p) => (
            <div class="page" key={p.key} {...tipHandlers(tipOf(t`集齐一页得 ${CODEX.reward} 传承碎片`))}>
              <b>
                {p.name}
                {rec.paid.includes(p.key) ? ' ✓' : ''}
              </b>
              <div class="codex-list">
                {p.entries.map((e) => (
                  <span
                    key={e.id}
                    class={seen.has(e.id) ? 'lit' : 'dim'}
                    data-codex={e.id}
                    {...tipHandlers(
                      seen.has(e.id)
                        ? tipOf(e.name, undefined, () => codexLines(e.id))
                        : tipOf(t`？？？`, undefined, () => [t`英雄带过一件后点亮`]),
                    )}
                  >
                    {seen.has(e.id) ? e.name : t`？？？`}
                  </span>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
