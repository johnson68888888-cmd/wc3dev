// Launcher codex card: every legend, set piece and special item, lit once the hero has carried it (codex.ts).
import type { JSX } from 'preact';
import { CODEX } from '../data/codex.ts';
import { CODEX_PAGES } from '../meta/codex.ts';
import { legacy } from '../meta/legacy.ts';
import { Icon } from './icons/icon.tsx';
import { tipHandlers, tipOf } from './tooltip.tsx';

export function CodexPanel(): JSX.Element {
  const rec = legacy.value;
  const seen = new Set(rec.codex);
  const all = CODEX_PAGES.reduce((n, p) => n + p.entries.length, 0);
  const got = CODEX_PAGES.reduce((n, p) => n + p.entries.filter((e) => seen.has(e.id)).length, 0);
  return (
    <section class="lcard well codex">
      <header class="lcard-head">
        <Icon name="stat:sight" />
        <h3>装备图鉴</h3>
        <span class="lcard-sub num">
          {got}/{all}
        </span>
      </header>
      <div class="codex-pages">
        {CODEX_PAGES.map((p) => (
          <div class="page" key={p.key} {...tipHandlers(tipOf(`集齐一页得 ${CODEX.reward} 传承碎片`))}>
            <b>
              {p.name}
              {rec.paid.includes(p.key) ? ' ✓' : ''}
            </b>
            <div class="codex-list">
              {p.entries.map((e) => (
                <span key={e.id} class={seen.has(e.id) ? 'lit' : 'dim'} data-codex={e.id}>
                  {seen.has(e.id) ? e.name : '？？？'}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
