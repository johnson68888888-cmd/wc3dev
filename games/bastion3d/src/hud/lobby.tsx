// Launcher play page: the maps in one strip, then the preview, the map's options and the battle setup side by side.
import type { JSX } from 'preact';
import { battleFront } from '../data/fronts.ts';
import { HELL } from '../data/game.ts';
import { LOBBY_DEFAULT_MAP, type MapField } from '../data/map.ts';
import { findMapPreset } from '../data/map-presets.ts';
import { t } from '../i18n/t.ts';
import { deployMap, StartStrip } from './front-preview.tsx';
import { Choice, Difficulty } from './lobby-choices.tsx';
import { Preview } from './lobby-preview.tsx';
import { BattleGallery } from './map-gallery.tsx';
import { RuleRow } from './rule-row.tsx';
import { activePresetKey, PresetStrip } from './rules-panel.tsx';
import { SeedRow } from './seed-row.tsx';
import { difficulty, mapChoice, rulesChoice, setMapChoice } from './state.ts';
import { TrialPanel } from './trial-panel.tsx';

/** The order follows what the preview shows first: ground, then growth, then sky. */
const CUSTOM_FIELDS: readonly MapField[] = ['size', 'relief', 'water', 'trees', 'biome', 'weather', 'spawn', 'fog'];
const FRONT_FIELDS: readonly MapField[] = ['size', 'trees', 'weather', 'fog'];

function MapOptions(): JSX.Element {
  const m = mapChoice.value;
  const f = battleFront(m);
  const preset = f ? findMapPreset(m) : undefined;
  return (
    <section class="battle-map">
      <header class="lcard-head">
        <h3>{t`地图选项`}</h3>
        <button
          type="button"
          class="link-btn"
          id="b-map-reset"
          onClick={() => (preset ? deployMap(preset) : setMapChoice({ ...LOBBY_DEFAULT_MAP }))}
        >
          {t`恢复地图默认`}
        </button>
      </header>
      {f ? <StartStrip front={f} /> : <SeedRow />}
      {(f ? FRONT_FIELDS : CUSTOM_FIELDS).map((field) => (
        <Choice key={field} field={field} />
      ))}
      {f && (
        <ul class="map-desc">
          {[f.desc, ...(preset?.layer.features ?? [])].map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

function goalText(): string {
  if (rulesChoice.value.endless) return t`无尽试炼 · 摧毁主巢获胜`;
  if (difficulty.value === HELL.v) return t`第 9 波尸王 · 第 12 波哀恸天父`;
  return t`共 ${rulesChoice.value.waves} 波`;
}

function BattleSetup({ onOpenRules }: { onOpenRules: () => void }): JSX.Element {
  return (
    <section class="battle-picks">
      <header class="lcard-head">
        <h3>{t`战役难度`}</h3>
        <small class="lcard-sub">{goalText()}</small>
      </header>
      <Difficulty />
      <TrialPanel />
      <header class="lcard-head">
        <h3>{t`规则预设`}</h3>
        <button type="button" class="link-btn" id="b-open-rules" onClick={onOpenRules}>
          {activePresetKey() ? t`自定义 →` : t`已定制，查看 →`}
        </button>
      </header>
      <PresetStrip compact />
      <RuleRow k="allies" />
    </section>
  );
}

export function PlayPane({ onOpenRules }: { onOpenRules: () => void }): JSX.Element {
  return (
    <div class="battle-layout">
      <BattleGallery />
      <div class="battle-cols">
        <Preview />
        <MapOptions />
        <BattleSetup onOpenRules={onOpenRules} />
      </div>
    </div>
  );
}
