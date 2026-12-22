// Launcher Play pane: live map preview with terrain legend, seed, quick presets, difficulty/trial, map options & tips.
import type { JSX } from 'preact';
import { battleFront } from '../data/fronts.ts';
import { HELL } from '../data/game.ts';
import { LOBBY_DEFAULT_MAP, MAP_CHOICES, MAP_SIZES, type MapField, type MapSpec } from '../data/map.ts';
import { findMapPreset, MAP_PRESETS } from '../data/map-presets.ts';
import { t } from '../i18n/t.ts';
import { BattleGallery, deployMap } from './front-preview.tsx';
import { Choice, Difficulty, Preview } from './lobby-choices.tsx';
import { PresetStrip, RuleRow } from './rules-panel.tsx';
import { difficulty, mapChoice, pressed, rulesChoice, setMapChoice } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';
import { TrialPanel } from './trial-panel.tsx';

const FIELDS = Object.keys(MAP_CHOICES) as MapField[];
const SEED_MAX = 2 ** 31 - 1;

const pick = (patch: Partial<MapSpec>): void => setMapChoice({ ...mapChoice.value, ...patch });
const roll = (): void => pick({ seed: Math.floor(Math.random() * SEED_MAX) });
function typed(e: Event): void {
  const v = Math.trunc(Math.abs(Number((e.currentTarget as HTMLInputElement).value)));
  if (Number.isFinite(v)) pick({ seed: Math.min(v, SEED_MAX) });
}

function SeedInput(): JSX.Element {
  const m = mapChoice.value;
  return (
    <label class="seed">
      <span>{t`种子`}</span>
      <input id="map-seed" type="number" min={0} max={SEED_MAX} value={m.seed} onChange={typed} />
      <button type="button" class="bev" id="b-roll" onClick={roll} {...tipHandlers(tipOf(t`随机地图种子`))}>
        {t`随机`}
      </button>
    </label>
  );
}
function BattleLibrary(): JSX.Element {
  return (
    <div class="battle-library">
      <header class="lcard-head">
        <h3>{t`战役地图`}</h3>
        <small class="lcard-sub">{t`共 ${MAP_PRESETS.length} 张`}</small>
      </header>
      <BattleGallery />
      <button
        type="button"
        class="bev"
        id="b-custom"
        aria-pressed={pressed(mapChoice.value.start === undefined)}
        onClick={() => setMapChoice({ ...LOBBY_DEFAULT_MAP })}
      >
        {t`自定义地图`}
      </button>
    </div>
  );
}
export function PlayPane({ onOpenRules }: { onOpenRules: () => void }): JSX.Element {
  const m = mapChoice.value;
  const f = battleFront(m);
  const activePreset = f ? findMapPreset(m) : undefined;
  const reset = () => (activePreset ? deployMap(activePreset) : setMapChoice({ ...LOBBY_DEFAULT_MAP }));
  return (
    <div class="battle-layout">
      <BattleLibrary />
      <div class="battle-preview">
        <header class="lcard-head">
          <h3>{activePreset?.name ?? t`自定义地图`}</h3>
          <small>{m.size === 'vast' ? t`全中立` : (f?.tag ?? MAP_CHOICES.relief.options[m.relief])}</small>
          <small class="lcard-sub">{t`${MAP_SIZES[m.size]} × ${MAP_SIZES[m.size]} 米`}</small>
        </header>
        <Preview />
        {f ? <span>{f.desc}</span> : <SeedInput />}
      </div>
      <div class="play-right battle-picks">
        <header class="lcard-head">
          <h3>{t`战场设置`}</h3>
          <button type="button" class="link-btn lcard-sub" id="b-map-reset" onClick={reset}>
            {t`恢复地图默认`}
          </button>
        </header>
        <div class={f ? 'picks' : 'picks custom-fields'}>
          {(f ? (['size', 'weather', 'trees', 'fog'] as const) : FIELDS).map((field) => (
            <Choice key={field} field={field} />
          ))}
        </div>
        <RuleRow k="allies" label={t`盟友`} tip={t`盟友在附近建城，独立发展并驰援。`} />
        <header class="lcard-head">
          <h3>{t`战役难度`}</h3>
          <small class="lcard-sub">
            {rulesChoice.value.endless
              ? t`无尽试炼 · 摧毁主巢获胜`
              : difficulty.value === HELL.v
                ? t`第 9 波尸王 · 第 12 波哀恸天父`
                : t`共 ${rulesChoice.value.waves} 波`}
          </small>
        </header>
        <Difficulty />
        <TrialPanel />
        <div class="qp-head">
          <span>{t`规则预设`}</span>
          <button type="button" class="link-btn" onClick={onOpenRules}>
            {t`自定义 →`}
          </button>
        </div>
        <PresetStrip compact />
      </div>
    </div>
  );
}
