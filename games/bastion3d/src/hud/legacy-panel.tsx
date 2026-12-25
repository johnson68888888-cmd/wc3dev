// Legacy UI: launcher vault (shards, kept gear, heirloom bring-in), talent tree, achievements, and end-screen store.
import { useSignal } from '@preact/signals';
import type { JSX } from 'preact';
import { ACHIEVEMENTS } from '../data/achievements.ts';
import { LEGACY, TREE, TREE_KEYS, type TreeKey } from '../data/legacy.ts';
import { type Gear, gearName } from '../gear/gear.ts';
import { t } from '../i18n/t.ts';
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
} from '../meta/legacy.ts';
import { G } from '../sim/game-state.ts';
import { shardLines } from './codex-text.ts';
import { gearTip, treeStep } from './gear-text.ts';
import { Icon } from './icons/icon.tsx';
import { ConfirmSheet } from './sheet.tsx';
import { gameMenu, pendingVaultDrop, pressed } from './state.ts';
import { hideTip, showTip, tipHandlers, tipOf } from './tooltip.tsx';
import { trialText } from './trial-panel.tsx';

/** Stat lines an item's card has room for; the tip lists them all. */
const SHOWN_STATS = 3;
/** One kept item: 带入下一局 marks it for the next game (a copy), 丢弃 asks, then throws it away. */
function Heir({ g, i }: { g: Gear; i: number }): JSX.Element {
  const on = carryPick.value === i;
  const tip = gearTip(g);
  const stats = tip.lines.filter((l) => l.kind !== 'flavour').slice(0, SHOWN_STATS);
  return (
    <div class="heir">
      <div class="heir-gear" onPointerEnter={(e: PointerEvent) => showTip({ item: tip }, e)} onPointerLeave={hideTip}>
        <span class="heir-icon">
          <Icon {...tip.icon} />
        </span>
        <b class={tip.look}>{tip.title}</b>
        <small>{tip.sub}</small>
        <ul>
          {stats.map((l) => (
            <li key={l.text}>{l.text}</li>
          ))}
        </ul>
      </div>
      <fieldset aria-label={gearName(g)}>
        <button
          type="button"
          class="bev"
          data-vault={i}
          aria-pressed={pressed(on)}
          onClick={() => {
            carryPick.value = on ? -1 : i;
          }}
        >
          {on ? t`下局带入 ✓` : t`带入下一局`}
        </button>
        <button
          type="button"
          class="bev x"
          onClick={() => {
            hideTip();
            pendingVaultDrop.value = i;
            gameMenu.value = 'drop-vault';
          }}
        >
          {t`丢弃`}
        </button>
      </fieldset>
    </div>
  );
}

/** Launcher: the vault's three places, filled or empty. */
export function VaultPanel(): JSX.Element {
  const rec = legacy.value;
  return (
    <section class="vault-card" aria-label={t`传承仓库`}>
      <header class="lcard-head">
        <h3>{t`传承仓库 ${rec.vault.length}/${LEGACY.vaultSlots}`}</h3>
      </header>
      <div class="vault-body">
        {rec.vault.map((g, i) => (
          <Heir key={i} g={g} i={i} />
        ))}
        {Array.from({ length: Math.max(0, LEGACY.vaultSlots - rec.vault.length) }, (_, i) => (
          <div
            class="heir vacant"
            key={`empty-${i}`}
            {...tipHandlers(tipOf(t`空位`, undefined, () => [t`对局结束时可存入一件装备，下局由英雄带入并随夜晚成长`]))}
          >
            {t`空位`}
          </div>
        ))}
      </div>
    </section>
  );
}

/** Two-step confirmation before permanently discarding an heirloom from the vault. */
export function VaultDropConfirm({ onClose }: { onClose: () => void }): JSX.Element {
  const i = pendingVaultDrop.value;
  const g = legacy.value.vault[i];
  const tag = g ? t`将永久丢弃「${gearName(g)}」，无法找回` : t`丢弃后无法找回`;
  return (
    <ConfirmSheet
      title={t`丢弃装备？`}
      tag={tag}
      cancelAct="cancel-drop"
      confirmAct="confirm-drop"
      confirmLabel={t`确认丢弃`}
      onCancel={onClose}
      onConfirm={() => {
        if (i >= 0) dropVault(i);
        onClose();
      }}
    />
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
      aria-disabled={why ? 'true' : undefined}
      {...tipHandlers(() => ({
        rich: {
          title: t`${n.branch}：${n.name}`,
          need: why || undefined,
          lines: cost === undefined ? [t`每级 ${treeStep(k)}`] : [t`每级 ${treeStep(k)}`, t`下一级 ${cost} 碎片`],
        },
      }))}
      onClick={() => {
        if (!why) treeBuy(k);
      }}
    >
      <small>{n.branch}</small>
      <b>{n.name}</b>
      <span class="pips" role="img" aria-label={`${lv}/${n.cost.length}`}>
        {n.cost.map((c, i) => (
          <i key={c} class={i < lv ? 'on' : undefined} />
        ))}
      </span>
      <span>{t`每级 ${treeStep(k)}`}</span>
      <em>{cost === undefined ? t`满级` : t`${cost} 碎片`}</em>
    </button>
  );
}

/** Launcher: legacy talents bought with shards, and the pure-game switch. */
export function TreePanel(): JSX.Element {
  return (
    <section class="tree">
      <header class="lcard-head">
        <h3>{t`传承天赋`}</h3>
        <small class="has-tip" {...tipHandlers(tipOf(t`传承碎片`, undefined, shardLines))}>
          {t`传承碎片`} <b id="shards">{legacy.value.shards}</b>
        </small>
        <label class="pure-opt">
          <input
            type="checkbox"
            class="switch"
            id="pure-run"
            checked={pureRun.value}
            onChange={(e) => {
              pureRun.value = (e.currentTarget as HTMLInputElement).checked;
            }}
          />
          <span>{t`纯净开局（不带传承装备与天赋）`}</span>
        </label>
      </header>
      <div class="nodes">
        {TREE_KEYS.map((k) => (
          <TreeButton key={k} k={k} />
        ))}
      </div>
    </section>
  );
}

/** Launcher: the achievements, unlocked ones lit (read-only). */
export function AchievementPanel(): JSX.Element {
  const have = legacy.value.ach;
  return (
    <section class="achievements">
      <header class="lcard-head">
        <h3>{t`战局成就`}</h3>
        <span class="lcard-sub num">
          {have.length}/{ACHIEVEMENTS.length}
        </span>
      </header>
      <ul>
        {ACHIEVEMENTS.map((a) => {
          const on = have.includes(a.id);
          return (
            <li key={a.id} class={on ? 'ach-lit' : undefined} data-ach={a.id}>
              <span class="ach-mark">{on ? '✔' : '○'}</span>
              <span>
                <span class="ach-name">{a.name}</span>
                <span class="ach-desc">{a.desc}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function EndStore({ gear }: { gear: { g: Gear; slot: number }[] }): JSX.Element {
  const vault = legacy.value.vault;
  const full = vault.length >= LEGACY.vaultSlots;
  const pick = useSignal(-1);
  const replaceIdx = full ? pick.value : undefined;
  return (
    <div class="store">
      {full ? (
        <>
          <small>{t`传承仓库已满（${vault.length}/${LEGACY.vaultSlots}），点选要替换的旧装备：`}</small>
          {vault.map((v, i) => (
            <button
              type="button"
              class="bev"
              key={`v-${i}`}
              data-replace={i}
              aria-pressed={pressed(pick.value === i)}
              onPointerEnter={(e: PointerEvent) => showTip({ item: gearTip(v, t`点击选中以替换此装备`) }, e)}
              onPointerLeave={hideTip}
              onClick={() => {
                pick.value = pick.value === i ? -1 : i;
              }}
            >
              {t`替换：${gearName(v)}`}
            </button>
          ))}
          <small>{t`再选一件本局装备存入（物品等级降到 ${LEGACY.vaultLv}，下局随夜晚长回来）：`}</small>
        </>
      ) : (
        <small>{t`选一件装备存入传承仓库（物品等级降到 ${LEGACY.vaultLv}，下局随夜晚长回来）：`}</small>
      )}
      {gear.map(({ g, slot }) => {
        const why = storeCheck(slot, replaceIdx);
        return (
          <button
            type="button"
            class="bev"
            key={slot}
            data-store={slot}
            aria-disabled={why ? 'true' : undefined}
            onPointerEnter={(e: PointerEvent) => showTip({ item: gearTip(g, why) }, e)}
            onPointerLeave={hideTip}
            onClick={() => {
              if (!why) {
                hideTip();
                storeGear(slot, replaceIdx);
              }
            }}
          >
            {gearName(g)}
          </button>
        );
      })}
    </div>
  );
}

/** End screen: shards earned, and the hero's gear to store (one per game). */
export function EndLegacy(): JSX.Element | null {
  const end = runEnd.value;
  if (!end) return null;
  const gear = G.hero.items.flatMap((it, slot) => (typeof it === 'object' && it ? [{ g: it, slot }] : []));
  return (
    <div class="legacy-end">
      <p {...tipHandlers(tipOf(t`传承碎片`, undefined, shardLines))}>
        {t`传承碎片 +`}
        <b id="run-shards">{end.shards}</b>
        {t`（共 ${legacy.value.shards}）`}
      </p>
      {end.unlocked > 0 && <p class="unlock">{t`解锁试炼 ${end.unlocked}：${trialText(end.unlocked)}`}</p>}
      {end.stored ? <p>{t`已存入传承仓库`}</p> : gear.length > 0 && <EndStore gear={gear} />}
    </div>
  );
}
