// Menu codex: every legend, set piece and special item, lit once the hero has carried it (codex.ts).
import type { JSX } from 'preact';
import { CODEX_PAGES } from '../codex.ts';
import { CODEX } from '../data/codex.ts';
import { legacy } from '../legacy.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

export function CodexPanel(): JSX.Element {
  const rec = legacy.value;
  const seen = new Set(rec.codex);
  const all = CODEX_PAGES.reduce((n, p) => n + p.entries.length, 0);
  return (
    <details class="fold codex">
      <summary>
        图鉴
        <span class="n">
          {CODEX_PAGES.reduce((n, p) => n + p.entries.filter((e) => seen.has(e.id)).length, 0)}/{all}
        </span>
      </summary>
      {CODEX_PAGES.map((p) => (
        <div class="page" key={p.key} {...tipHandlers(tipOf(`集齐一页得 ${CODEX.reward} 传承碎片`))}>
          <b>
            {p.name}
            {rec.paid.includes(p.key) ? ' ✓' : ''}
          </b>
          {p.entries.map((e) => (
            <span key={e.id} class={seen.has(e.id) ? 'lit' : 'dim'} data-codex={e.id}>
              {seen.has(e.id) ? e.name : '？？？'}
            </span>
          ))}
        </div>
      ))}
    </details>
  );
}
