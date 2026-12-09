// Legacy UI: the menu's vault (shards, kept gear, the item to bring in), legacy talents, and the end screen's shards
// and store row.
import type { JSX } from 'preact';
import { ACHIEVEMENTS } from '../data/achievements.ts';
import { LEGACY, TREE, TREE_KEYS, type TreeKey } from '../data/legacy.ts';
import { G } from '../game-state.ts';
import { gearName } from '../gear.ts';
import {
  carryPick,
  dropVault,
  legacy,
  pureRun,
  runEnd,
  storeCheck,
  storeGear,
  treeBuy,
  treeBuyCheck,
} from '../legacy.ts';
import { gearTip, treeStep } from './gear-text.ts';
import { pressed } from './state.ts';
import { hideTip, showTip, tipHandlers, tipOf } from './tooltip.tsx';
import { trialText } from './trial-panel.tsx';

/** Menu: shards and vault; click an item to bring it into the next game (a copy), × throws it away. */
export function VaultPanel(): JSX.Element {
  const rec = legacy.value;
  return (
    <fieldset class="vault" aria-label="传承仓库">
      <legend>
        传承仓库 {rec.vault.length}/{LEGACY.vaultSlots} · 碎片 <b id="shards">{rec.shards}</b>
      </legend>
      {rec.vault.length === 0 && <small class="hint">对局结束时可以把一件装备存进来，下局带入</small>}
      {rec.vault.map((g, i) => (
        // the vault index is the identity
        <span class="heir" key={i}>
          <button
            type="button"
            class="bev"
            data-vault={i}
            aria-pressed={pressed(carryPick.value === i)}
            onPointerEnter={(e: PointerEvent) => showTip({ item: gearTip(g, null, '点击选择带入下一局') }, e)}
            onPointerLeave={hideTip}
            onClick={() => {
              carryPick.value = carryPick.value === i ? -1 : i;
            }}
          >
            {gearName(g)}
          </button>
          <button type="button" class="bev x" {...tipHandlers(tipOf('丢弃'))} onClick={() => dropVault(i)}>
            ×
          </button>
        </span>
      ))}
    </fieldset>
  );
}

/** One legacy talent: its levels, what they add, the next level's price. */
function TreeButton({ k }: { k: TreeKey }): JSX.Element {
  const n = TREE[k];
  const lv = legacy.value.tree[k] ?? 0;
  const why = treeBuyCheck(k);
  const cost = n.cost[lv];
  return (
    <button
      type="button"
      class="bev"
      data-tree={k}
      disabled={!!why}
      {...tipHandlers(
        tipOf(`${n.branch}：${n.name}`, undefined, () => [
          `每级 ${treeStep(k)}`,
          cost === undefined ? '已满级' : `下一级 ${cost} 碎片`,
        ]),
      )}
      onClick={() => treeBuy(k)}
    >
      {n.name} {lv}/{n.cost.length}
      <small>{cost === undefined ? '满级' : `${cost} 碎片`}</small>
    </button>
  );
}

/** Menu: legacy talents bought with shards, and the pure-game switch. */
export function TreePanel(): JSX.Element {
  return (
    <details class="fold tree">
      <summary>传承天赋</summary>
      <div class="nodes">
        {TREE_KEYS.map((k) => (
          <TreeButton key={k} k={k} />
        ))}
      </div>
      <label>
        <input
          type="checkbox"
          id="pure-run"
          checked={pureRun.value}
          onChange={(e) => {
            pureRun.value = (e.currentTarget as HTMLInputElement).checked;
          }}
        />
        纯净开局（不带传承装备和天赋）
      </label>
    </details>
  );
}

/** Menu: the achievements, unlocked ones lit (read-only). */
export function AchievementPanel(): JSX.Element {
  const have = legacy.value.ach;
  return (
    <details class="fold achievements">
      <summary>
        成就
        <span class="n">
          {have.length}/{ACHIEVEMENTS.length}
        </span>
      </summary>
      <ul>
        {ACHIEVEMENTS.map((a) => (
          <li key={a.id} data-ach={a.id}>
            {have.includes(a.id) ? '✔' : '○'} {a.name}：{a.desc}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** End screen: shards earned, and the hero's gear to store (one per game). */
export function EndLegacy(): JSX.Element | null {
  const end = runEnd.value;
  if (!end) return null;
  const gear = G.hero.items.flatMap((it, slot) => (typeof it === 'object' && it ? [{ g: it, slot }] : []));
  return (
    <div class="legacy-end">
      <p>
        传承碎片 +<b id="run-shards">{end.shards}</b>（共 {legacy.value.shards}）
      </p>
      {end.unlocked > 0 && (
        <p class="unlock">
          解锁试炼 {end.unlocked}：{trialText(end.unlocked)}
        </p>
      )}
      {end.stored ? (
        <p>已存入传承仓库</p>
      ) : (
        gear.length > 0 && (
          <div class="store">
            <small>选一件装备存入传承仓库（物品等级降到 {LEGACY.vaultLv}，下局随夜晚长回来）：</small>
            {gear.map(({ g, slot }) => {
              const why = storeCheck(slot);
              return (
                <button
                  type="button"
                  class="bev"
                  key={slot}
                  data-store={slot}
                  disabled={!!why}
                  onPointerEnter={(e: PointerEvent) => showTip({ item: gearTip(g, null, why) }, e)}
                  onPointerLeave={hideTip}
                  onClick={() => storeGear(slot)}
                >
                  {gearName(g)}
                </button>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}
