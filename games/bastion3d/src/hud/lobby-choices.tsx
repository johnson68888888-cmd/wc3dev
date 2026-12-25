// Launcher choices of the play page: one map option per row, and the difficulty list.
import type { JSX } from 'preact';
import { DIFFICULTIES, HELL, WAVE_DEF } from '../data/game.ts';
import { MAP_CHOICES, MAP_SIZES, type MapField } from '../data/map.ts';
import { t } from '../i18n/t.ts';
import { OptionRow } from './option-row.tsx';
import { difficulty, mapChoice, pressed, setDifficulty, setMapChoice } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

const MAP_FIELD_TIPS: Record<MapField, string> = {
  size: t`地图边长（米）；超大 / 巨型地图提供更开阔的防线空间与更多野怪营地`,
  spawn: t`开局自选：进图全视野亲自选址建基地（支持高地建城）；随机：避开中心与贴边；边角：易守难攻；中央：四面受敌`,
  trees: t`决定全图森林覆盖率与营地周边可开采林地数量（实时刷新左侧地图预览）`,
  water: t`海岸大幅收窄不再浪费空间；湖泊/海边阻挡僵尸，且水边 3 米内可建高产「渔港码头」（升 3 级解锁岸防重炮）`,
  relief: t`结构化 RTS 高地：环谷高地（四象限宽敞基地台地+中央谷地）、中央孤城（双层大主城+四向坡道）、峡谷山脊（双翼阶梯卡大关口）；高处远程 +30% 射程与 +25% 伤害`,
  biome: t`雪原地表覆霜，夜里未燃烧的僵尸走得更慢`,
  weather: t`雨雾缩小视野，雨雪抑制火势、拖慢尸群。积雪只减慢未燃烧的僵尸`,
  fog: t`开启后需士兵、瞭望塔或火盆照亮未知区域；关闭则全图常亮`,
};

const DIFF_TIPS: Record<number, string> = {
  0.6: t`尸潮数量与休眠僵尸为标准 0.6 倍，适合轻松发育与熟悉机制`,
  1: t`经典平衡尸潮规模（1×），推荐常规战役体验`,
  1.5: t`尸潮规模提升至 1.5 倍，需要及时升级城防与驻军协同`,
  2.2: t`尸潮规模高达 2.2 倍，考验极限运营、防线布局与英雄清野`,
  [HELL.v]: t`第 2 波起，每波增加基础生命的 ${Math.round(WAVE_DEF.hellHpPerWave * 100)}%。两位首领都要击败。`,
};

export function Choice({ field }: { field: MapField }): JSX.Element {
  const c = MAP_CHOICES[field];
  const rows = Object.entries(c.options);
  const m = mapChoice.value;
  return (
    <OptionRow
      label={c.label}
      tip={MAP_FIELD_TIPS[field]}
      attr="map"
      items={rows.map(([v, name]) => ({
        key: `${field}:${v}`,
        name: field === 'size' ? MAP_SIZES[v as keyof typeof MAP_SIZES] : name,
        on: m[field] === v,
      }))}
      onPick={(i) => setMapChoice({ ...m, [field]: rows[i][0] })}
    />
  );
}

export function Difficulty(): JSX.Element {
  return (
    <fieldset class="diff" aria-label={t`难度`}>
      {DIFFICULTIES.map((d) => (
        <button
          type="button"
          class="bev"
          key={d.v}
          data-diff={d.v}
          aria-pressed={pressed(difficulty.value === d.v)}
          {...tipHandlers(tipOf(t`${d.name}难度`, undefined, () => [DIFF_TIPS[d.v] ?? t`尸潮规模 ×${d.v}`]))}
          onClick={() => setDifficulty(d.v)}
        >
          <b>{d.name}</b>
          <small>{t`尸潮 ×${d.v}`}</small>
        </button>
      ))}
    </fieldset>
  );
}
