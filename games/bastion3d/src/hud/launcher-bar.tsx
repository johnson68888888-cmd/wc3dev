// Launcher bottom bar, the same on every page: the match the choices make, continue the newest save, and start.
import type { JSX } from 'preact';
import { bootStage, launchLoadNewest, launchStartGame } from '../app/engine-bridge.ts';
import { battleFront } from '../data/fronts.ts';
import { HELL } from '../data/game.ts';
import { MAP_CHOICES, MAP_SIZES } from '../data/map.ts';
import { findMapPreset } from '../data/map-presets.ts';
import { customRuleCount, estMatchMinutes } from '../data/rules.ts';
import { currentLang, t } from '../i18n/t.ts';
import { difficultyName, newestSlot, type SaveMeta, waveName } from '../save/save-meta.ts';
import { bestLabel } from './run-table.tsx';
import { bestRev, canContinue, difficulty, mapChoice, rulesChoice, slotList, starting } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

/** Runs one launch at a time: the buttons grey out until it is done. */
async function launch(run: () => Promise<void>): Promise<void> {
  if (starting.value) return;
  starting.value = true;
  try {
    await run();
  } finally {
    starting.value = false;
  }
}

/** Starts a game on the launcher's map & custom rules (booting the 3D engine lazily if needed). */
export const startMatch = (): Promise<void> =>
  launch(() => launchStartGame(difficulty.value, mapChoice.value, rulesChoice.value));

function newestMeta(): SaveMeta | null {
  const list = slotList.value;
  const idx = newestSlot(list);
  return idx >= 0 ? (list[idx] ?? null) : null;
}

function saveTipLines(meta: SaveMeta): string[] {
  const when = meta.time
    ? new Date(meta.time).toLocaleString(currentLang() === 'en' ? 'en-US' : 'zh-CN', { hour12: false })
    : t`较早存档`;
  return [t`${meta.map} · ${meta.difficulty}难度 · 英雄 Lv${meta.heroLevel}`, t`保存于 ${when}`];
}

/** Name of the picked battlefield, then what sets it apart: the start base, or a custom map's size and relief. */
function mapWords(): [string, string] {
  const m = mapChoice.value;
  const base = battleFront(m)?.bases[m.start ?? 0];
  if (base) return [findMapPreset(m)?.name ?? '', `${'ABCD'[m.start ?? 0]} ${base[2]}`];
  return [t`自定义地图`, `${MAP_SIZES[m.size]} · ${MAP_CHOICES.relief.options[m.relief]}`];
}

function Summary(): JSX.Element {
  const m = mapChoice.value;
  const r = rulesChoice.value;
  const diff = difficulty.value;
  const best = !r.endless && !r.dayCycle && bestRev.value >= 0 ? bestLabel(m, diff) : null;
  const custom = customRuleCount(r, m.trees, diff);
  const [map, detail] = mapWords();
  const waves = r.endless ? t`无尽试炼` : t`${r.waves} 波`;
  const rows: [string, string, string | null][] = [
    [t`地图`, map, detail],
    [t`难度`, difficultyName(diff), diff === HELL.v ? t`双首领` : null],
    [t`尸潮`, waves, r.endless ? t`不限时` : t`约 ${estMatchMinutes(r)} 分钟`],
    [t`规则`, r.dayCycle ? t`沙盒` : custom ? t`定制 ${custom} 项` : t`标准`, null],
    ...(best ? [[t`最佳`, best, null] as [string, string, null]] : []),
  ];
  return (
    <dl class="lsum" id="map-setup">
      {rows.map(([k, v, more]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>
            {v}
            {more && <small>{more}</small>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function ContinueButton(): JSX.Element {
  const latest = newestMeta();
  return (
    <button
      type="button"
      class="bev lcont"
      id="b-load"
      hidden={!canContinue.value}
      disabled={starting.value}
      {...(latest ? tipHandlers(tipOf(t`继续存档`, undefined, () => saveTipLines(latest))) : {})}
      onClick={() => void launch(() => launchLoadNewest(latest ?? undefined))}
    >
      <b>{rulesChoice.value.dayCycle ? t`继续沙盒` : t`继续存档`}</b>
      {latest && <small>{`${waveName(latest.wave)} · ${latest.difficulty}`}</small>}
    </button>
  );
}

export function LaunchBar(): JSX.Element {
  const busy = starting.value;
  return (
    <footer class="lfoot">
      <Summary />
      {bootStage.value && <span class="boot-pill">{bootStage.value}</span>}
      <ContinueButton />
      <button
        type="button"
        class={rulesChoice.value.dayCycle ? 'go sandbox' : 'go'}
        id="b-start"
        disabled={busy}
        onClick={startMatch}
      >
        {busy ? t`准备中…` : rulesChoice.value.dayCycle ? t`开始沙盒` : t`开始战役`}
      </button>
    </footer>
  );
}
