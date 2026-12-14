// Save slot list (game menu): each slot's meta with save / load / delete; overwriting or deleting asks first.
import { useSignal } from '@preact/signals';
import type { JSX } from 'preact';
import { deleteSlot, loadSlot, saveSlot } from '../app/session.ts';
import { SAVE_SLOTS } from '../data/view.ts';
import type { SaveMeta } from '../save/save-meta.ts';
import { slotList } from './state.ts';

const slotName = (n: number): string => (n ? `存档位 ${n}` : '快速存档');
const when = (t: number): string => (t ? new Date(t).toLocaleString('zh-CN', { hour12: false }) : '较早的存档');

function Row(p: { n: number; meta: SaveMeta | undefined; onLoad: () => void }): JSX.Element {
  const { n, meta } = p;
  const ask = useSignal<'' | 'save' | 'delete'>('');
  const confirm = (what: 'save' | 'delete'): void => {
    ask.value = what;
  };
  const run = async (): Promise<void> => {
    const what = ask.value;
    ask.value = '';
    if (what === 'save') await saveSlot(n);
    else await deleteSlot(n);
  };
  return (
    <div class="slot" data-slot={n}>
      <div class="slot-info">
        <b>{slotName(n)}</b>
        {meta ? (
          <span>
            {when(meta.time)} · 第 {meta.wave} 波 · {meta.map} · {meta.difficulty} · 英雄 Lv{meta.heroLevel}
          </span>
        ) : (
          <span>空</span>
        )}
      </div>
      {ask.value ? (
        <>
          <button type="button" class="bev" data-act="yes" onClick={run}>
            {ask.value === 'save' ? '确认覆盖' : '确认删除'}
          </button>
          <button type="button" class="bev" data-act="no" onClick={() => (ask.value = '')}>
            取消
          </button>
        </>
      ) : (
        <>
          <button type="button" class="bev" data-act="save" onClick={() => (meta ? confirm('save') : void saveSlot(n))}>
            存档
          </button>
          <button
            type="button"
            class="bev"
            data-act="load"
            disabled={!meta}
            onClick={() => {
              p.onLoad();
              void loadSlot(n);
            }}
          >
            读档
          </button>
          <button type="button" class="bev" data-act="delete" disabled={!meta} onClick={() => confirm('delete')}>
            删除
          </button>
        </>
      )}
    </div>
  );
}

export function SaveSlotList(p: { onLoad: () => void }): JSX.Element {
  const metas = slotList.value;
  return (
    <div class="slots">
      {Array.from({ length: SAVE_SLOTS + 1 }, (_, n) => (
        <Row key={n} n={n} meta={metas[n]} onLoad={p.onLoad} />
      ))}
    </div>
  );
}
