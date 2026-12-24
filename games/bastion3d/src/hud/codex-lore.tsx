// Codex pages that need nothing collected: siege and city defence, the horde's mutations, the story of the calamities.
import type { JSX } from 'preact';
import { CALAMITY_DEEDS, CALAMITY_STORY } from '../data/calamity-lore.ts';
import { CALAMITY_TABLE, CRADLES, KINDS } from '../data/calamity-nests.ts';
import { FIEND_KEY, FIEND_STATS } from '../data/calamity-wild.ts';
import { MUTATION_KEYS, MUTATIONS } from '../data/mutations.ts';
import { t } from '../i18n/t.ts';
import { Icon } from './icons/icon.tsx';
import { tipHandlers, tipOf } from './tooltip.tsx';

function SiegePage(): JSX.Element {
  return (
    <div class="page">
      <b>{t`城防与破城`}</b>
      <div class="codex-list">
        <span class="lit">{t`城门 · 三格石门，我方可过，敌人当墙。三段完好石墙可改造。`}</span>
        <span class="lit">{t`寒霜塔 · 魔法溅射，减速 30%，升级凛冬后减速 40%。`}</span>
        <span class="lit">{t`裂石爆尸 · 接触建筑或死亡时炸伤 2.5 米内的建筑和士兵。`}</span>
      </div>
    </div>
  );
}
function MutationPage(): JSX.Element {
  return (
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
  );
}
function CalamityPage(): JSX.Element {
  return (
    <div class="page">
      <b>{t`封印之下的五个孩子`}</b>
      {CALAMITY_STORY.map((p) => (
        <p key={p} class="codex-story">
          {p}
        </p>
      ))}
      <div class="codex-list">
        {KINDS.map((k) => {
          const { name } = FIEND_STATS[k];
          return (
            <span
              class="lit fiend"
              key={k}
              {...tipHandlers(
                tipOf(`${CALAMITY_TABLE[CRADLES[k].key].name} · ${name}`, undefined, () => [CALAMITY_DEEDS[k]]),
              )}
            >
              <Icon name={FIEND_KEY[k]} />
              {name}
            </span>
          );
        })}
      </div>
    </div>
  );
}
/** Each page by its button's label, its heading and what the button says when hovered. */
export const LORE = {
  siege: { label: t`攻城`, title: t`攻城图鉴`, tip: t`查看攻城与城防图鉴`, page: SiegePage },
  mutations: { label: t`变异`, title: t`变异图鉴`, tip: t`查看尸潮变异图鉴`, page: MutationPage },
  calamities: { label: t`灾厄`, title: t`灾厄图鉴`, tip: t`查看五大灾厄的来历`, page: CalamityPage },
} as const;
export type LoreKey = keyof typeof LORE;
export const LORE_KEYS = Object.keys(LORE) as LoreKey[];
