// Codex pages that need nothing collected: siege and city defence, the horde's mutations, the story of the calamities.
// Every entry is a card with its picture, name and what it does, the numbers taken from the rules' own tables.
import type { ComponentChildren, JSX } from 'preact';
import { statLine } from '../buildings/upgrade.ts';
import { BLOAT } from '../data/bloat.ts';
import { BREAKER } from '../data/breaker.ts';
import { BDEF, type BuildingDef } from '../data/buildings.ts';
import { CALAMITY_DEEDS, CALAMITY_STORY } from '../data/calamity-lore.ts';
import { CALAMITY_TABLE, CRADLES, KINDS } from '../data/calamity-nests.ts';
import { FIEND_KEY, FIEND_STATS } from '../data/calamity-wild.ts';
import { SPECIAL_STATS } from '../data/foe-stats.ts';
import { MUTATION_CAP, MUTATION_KEYS, MUTATIONS } from '../data/mutations.ts';
import { RAM } from '../data/ram.ts';
import { t } from '../i18n/t.ts';

import { joinClauses } from './describe.ts';
import { Icon, type IconName } from './icons/icon.tsx';

interface Entry {
  readonly icon: IconName;
  readonly name: string;
  readonly sub?: string;
  readonly text: string;
}
/** One group of cards under its heading. */
function Cards({ title, list, children }: { title: string; list: readonly Entry[]; children?: ComponentChildren }) {
  return (
    <div class="page">
      <b>{title}</b>
      {children}
      <div class="lore-cards">
        {list.map((e) => (
          <article key={e.name}>
            <Icon name={e.icon} />
            <h4>
              {e.name}
              {e.sub && <span class="lore-sub">{e.sub}</span>}
            </h4>
            <p>{e.text}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

/** What a building of the defence does, then its weapon. */
const workText = (d: BuildingDef): string => joinClauses([d.note ?? '', d.range ? t`${statLine(d)}。` : '']);
const WORKS = ['swall', 'gate', 'tower', 'frost', 'ballista', 'catapult'] as const;
const BREAKERS: readonly Entry[] = [
  {
    icon: 'foe:ram',
    name: SPECIAL_STATS.ram.name,
    sub: t`第 ${RAM.from} 波起`,
    text: t`对木质建筑伤害 ×${RAM.woodMul}。要害处用石墙，见到先集火。`,
  },
  {
    icon: 'foe:breaker',
    name: SPECIAL_STATS.breaker.name,
    sub: t`第 ${BREAKER.from} 波起`,
    text: t`碰到建筑或死亡时炸开，${BREAKER.radius} 米内建筑受 ${BREAKER.building}、士兵受 ${BREAKER.soldier} 伤害。在墙外打掉。`,
  },
  {
    icon: 'foe:bloat',
    name: SPECIAL_STATS.bloat.name,
    sub: t`第 ${BLOAT.from} 波起`,
    text: t`死时炸伤 ${BLOAT.r} 米内的士兵，每人 ${BLOAT.dmg} 点魔法伤害。近战别贴着打。`,
  },
  {
    icon: 'foe:spitter',
    name: SPECIAL_STATS.spitter.name,
    text: t`${SPECIAL_STATS.spitter.range} 米外吐腐液，专打士兵，伤不到建筑。让箭塔和狙击手先点掉。`,
  },
];

function SiegePage(): JSX.Element {
  return (
    <>
      <Cards title={t`守城`} list={WORKS.map((k) => ({ icon: k, name: BDEF[k].name, text: workText(BDEF[k]) }))} />
      <Cards title={t`破城的尸潮`} list={BREAKERS} />
    </>
  );
}
function MutationPage(): JSX.Element {
  return (
    <Cards
      title={t`尸潮用腐肉研究变异`}
      list={MUTATION_KEYS.map((k) => {
        const d = MUTATIONS[k];
        return { icon: d.icon, name: d.name, sub: t`${d.essence} 腐肉 · ${d.time} 秒`, text: d.tip };
      })}
    >
      <p class="lore-intro">{t`只在完整尸潮阵营出现：噩梦最多 ${MUTATION_CAP.nightmare} 项，地狱最多 ${MUTATION_CAP.hell} 项。`}</p>
    </Cards>
  );
}
function CalamityPage(): JSX.Element {
  return (
    <Cards
      title={t`封印之下的五个孩子`}
      list={KINDS.map((k) => ({
        icon: FIEND_KEY[k],
        name: FIEND_STATS[k].name,
        sub: CALAMITY_TABLE[CRADLES[k].key].name,
        text: CALAMITY_DEEDS[k],
      }))}
    >
      {CALAMITY_STORY.map((p) => (
        <p key={p} class="lore-intro">
          {p}
        </p>
      ))}
    </Cards>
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
