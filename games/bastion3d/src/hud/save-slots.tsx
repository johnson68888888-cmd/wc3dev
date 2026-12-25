// Save slot list (game menu & launcher): each slot's meta with optional save, load and delete; destructive actions ask
// first.
import { useSignal } from '@preact/signals';
import type { JSX } from 'preact';
import { SAVE_SLOTS } from '../data/view.ts';
import { currentLang, t } from '../i18n/t.ts';
import { newestSlot, type SaveMeta, waveName } from '../save/save-meta.ts';
import { removeSlot } from '../save/save-store.ts';
import { slotList, starting } from './state.ts';
import { hideTip, tipHandlers } from './tooltip.tsx';

const slotName = (n: number): string => (n ? t`存档位 ${n}` : t`快速存档`);
const when = (ms: number): string =>
  ms ? new Date(ms).toLocaleString(currentLang() === 'en' ? 'en-US' : 'zh-CN', { hour12: false }) : t`较早的存档`;

interface RowProps {
  n: number;
  meta: SaveMeta | undefined;
  onLoad: (n: number, meta: SaveMeta) => void;
  onSave?: (n: number) => Promise<void>;
}

function SlotActions(p: RowProps & { onAsk: (what: 'save' | 'delete') => void }): JSX.Element {
  const { n, meta, onLoad, onSave, onAsk } = p;
  const loadBlocked = !meta || starting.value;
  return (
    <>
      {onSave && (
        <button type="button" class="bev" data-act="save" onClick={() => (meta ? onAsk('save') : void onSave(n))}>
          {t`存档`}
        </button>
      )}
      <button
        type="button"
        class="bev"
        data-act="load"
        aria-disabled={loadBlocked ? 'true' : undefined}
        {...tipHandlers(() => ({
          rich: {
            title: t`读档`,
            need: !meta ? t`该存档位为空` : starting.value ? t`正在载入战局…` : undefined,
            lines: meta && !starting.value ? [onSave ? t`读取此存档并替换当前进度` : t`从此存档继续战役`] : [],
          },
        }))}
        onClick={() => {
          if (!meta || starting.value) return;
          hideTip();
          onLoad(n, meta);
        }}
      >
        {t`读档`}
      </button>
      <button
        type="button"
        class="bev"
        data-act="delete"
        aria-disabled={!meta ? 'true' : undefined}
        {...tipHandlers(() => ({
          rich: {
            title: t`删除存档`,
            need: !meta ? t`该存档位为空` : undefined,
            lines: meta ? [t`删除此槽位中的存档`] : [],
          },
        }))}
        onClick={() => {
          if (!meta) return;
          hideTip();
          onAsk('delete');
        }}
      >
        {t`删除`}
      </button>
    </>
  );
}

/** What a slot holds, in columns that line up from row to row. */
function SlotInfo({ n, meta, newest }: { n: number; meta: SaveMeta | undefined; newest: boolean }): JSX.Element {
  return (
    <>
      <b class="slot-name">
        {slotName(n)}
        {newest && <em>{t`最新`}</em>}
      </b>
      {meta ? (
        <span class="slot-info">
          <b>{waveName(meta.wave)}</b>
          <span>{t`${meta.map} · ${meta.difficulty} · 英雄 Lv${meta.heroLevel}`}</span>
          <time>{when(meta.time)}</time>
        </span>
      ) : (
        <span class="slot-info empty">{t`空`}</span>
      )}
    </>
  );
}

function Row(p: RowProps & { newest: boolean }): JSX.Element {
  const { n, meta, onSave } = p;
  const ask = useSignal<'' | 'save' | 'delete'>('');
  const run = async (): Promise<void> => {
    const what = ask.value;
    ask.value = '';
    if (what === 'save' && onSave) await onSave(n);
    else if (what === 'delete') await removeSlot(n);
  };
  return (
    <div class="slot" data-slot={n}>
      <SlotInfo n={n} meta={meta} newest={p.newest} />
      {ask.value ? (
        <>
          <button type="button" class="bev danger" data-act="yes" onClick={run}>
            {ask.value === 'save' ? t`确认覆盖` : t`确认删除`}
          </button>
          <button type="button" class="bev" data-act="no" onClick={() => (ask.value = '')}>
            {t`取消`}
          </button>
        </>
      ) : (
        <SlotActions {...p} onAsk={(what) => (ask.value = what)} />
      )}
    </div>
  );
}

export function SaveSlotList(p: {
  onLoad: (n: number, meta: SaveMeta) => void;
  onSave?: (n: number) => Promise<void>;
}): JSX.Element {
  const metas = slotList.value;
  const newest = newestSlot(metas);
  return (
    <div class="slots">
      {Array.from({ length: SAVE_SLOTS + 1 }, (_, n) => (
        <Row key={n} n={n} meta={metas[n]} newest={n === newest} onLoad={p.onLoad} onSave={p.onSave} />
      ))}
    </div>
  );
}
