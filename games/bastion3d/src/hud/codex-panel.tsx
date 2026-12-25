// Launcher codex card: every legend, set piece and special item, lit once the hero has carried it (codex.ts), and the
// pages of codex-lore.tsx behind one button each.

import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { CODEX } from '../data/codex.ts';
import { t } from '../i18n/t.ts';
import { CODEX_PAGES } from '../meta/codex.ts';
import { legacy } from '../meta/legacy.ts';
import { LORE, LORE_KEYS, type LoreKey } from './codex-lore.tsx';
import { codexLines } from './codex-text.ts';
import { pressed } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

function GearPages({ seen, paid }: { seen: ReadonlySet<string>; paid: readonly string[] }): JSX.Element {
  return (
    <>
      {CODEX_PAGES.map((p) => (
        <div class="page" key={p.key}>
          <b class="has-tip" {...tipHandlers(tipOf(p.name, undefined, () => [t`集齐一页得 ${CODEX.reward} 传承碎片`]))}>
            {p.name}
            <small class="num">
              {p.entries.filter((e) => seen.has(e.id)).length}/{p.entries.length}
              {paid.includes(p.key) ? ' ✓' : ''}
            </small>
          </b>
          <div class="codex-grid">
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
                {seen.has(e.id) ? e.name : t`？`}
              </span>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

/** What the card shows: the collected gear, or one of the pages that need nothing collected. */
function BookTabs({ book, open }: { book: LoreKey | 'gear'; open: (b: LoreKey | 'gear') => void }): JSX.Element {
  const tabs = [
    { key: 'gear' as const, label: t`装备`, tip: t`英雄带过的传奇、套装和特殊装备` },
    ...LORE_KEYS.map((key) => ({ key, label: LORE[key].label, tip: LORE[key].tip })),
  ];
  return (
    <fieldset class="codex-tabs" aria-label={t`图鉴`}>
      {tabs.map((b) => (
        <button
          key={b.key}
          type="button"
          class="bev"
          data-lore={b.key}
          aria-pressed={pressed(book === b.key)}
          onClick={() => open(b.key)}
          {...tipHandlers(tipOf(b.tip))}
        >
          {b.label}
        </button>
      ))}
    </fieldset>
  );
}

export function CodexPanel(): JSX.Element {
  const [book, setBook] = useState<LoreKey | 'gear'>('gear');
  const rec = legacy.value;
  const Page = book !== 'gear' && LORE[book].page;
  return (
    <section class="codex">
      <header class="lcard-head">
        <h3>{book === 'gear' ? t`装备图鉴` : LORE[book].title}</h3>
        <BookTabs book={book} open={setBook} />
      </header>
      <div class="codex-pages">{Page ? <Page /> : <GearPages seen={new Set(rec.codex)} paid={rec.paid} />}</div>
    </section>
  );
}
