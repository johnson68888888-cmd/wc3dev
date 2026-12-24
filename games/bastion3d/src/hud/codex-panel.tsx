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
import { Icon } from './icons/icon.tsx';
import { tipHandlers, tipOf } from './tooltip.tsx';

function GearPages({ seen, paid }: { seen: ReadonlySet<string>; paid: readonly string[] }): JSX.Element {
  return (
    <>
      {CODEX_PAGES.map((p) => (
        <div class="page" key={p.key} {...tipHandlers(tipOf(t`集齐一页得 ${CODEX.reward} 传承碎片`))}>
          <b>
            {p.name}
            {paid.includes(p.key) ? ' ✓' : ''}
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
      ))}
    </>
  );
}

export function CodexPanel(): JSX.Element {
  const [lore, setLore] = useState<LoreKey>();
  const rec = legacy.value;
  const seen = new Set(rec.codex);
  const all = CODEX_PAGES.reduce((n, p) => n + p.entries.length, 0);
  const got = CODEX_PAGES.reduce((n, p) => n + p.entries.filter((e) => seen.has(e.id)).length, 0);
  const Page = lore && LORE[lore].page;
  return (
    <section class="lcard well codex">
      <header class="lcard-head">
        <Icon name="stat:sight" />
        <h3>{lore ? LORE[lore].title : t`装备图鉴`}</h3>
        {LORE_KEYS.map((k) => (
          <button
            key={k}
            type="button"
            class="bev codex-toggle"
            data-lore={k}
            onClick={() => setLore(k === lore ? undefined : k)}
            {...tipHandlers(tipOf(k === lore ? t`切回装备图鉴` : LORE[k].tip))}
          >
            {k === lore ? t`装备` : LORE[k].label}
          </button>
        ))}
        <span class="lcard-sub num">{lore ? '' : `${got}/${all}`}</span>
      </header>
      <div class="codex-pages">{Page ? <Page /> : <GearPages seen={seen} paid={rec.paid} />}</div>
    </section>
  );
}
