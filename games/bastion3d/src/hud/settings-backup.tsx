// 备份 buttons of the settings pane: export the prefs and the legacy record to a file, import one back.
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { exportBackup, importBackup } from '../save/backup.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

const note = signal('');

async function open(e: Event, done: () => void): Promise<void> {
  const input = e.currentTarget as HTMLInputElement;
  const f = input.files?.[0];
  input.value = '';
  if (!f) return;
  note.value = importBackup(await f.text()) || '已导入';
  if (note.value === '已导入') done();
}

const EXPORT_TIP = '含全部设置、最佳成绩与传承存档（碎片、仓库、天赋、图鉴、成就）';
const IMPORT_TIP = '读取 JSON 备份并覆盖当前的设置与传承数据';

/** 导出 / 导入: `onImported` runs after a backup was applied. */
export function BackupButtons(p: { onImported: () => void }): JSX.Element {
  return (
    <>
      <button
        type="button"
        class="bev"
        data-act="backup-export"
        {...tipHandlers(tipOf('导出备份', undefined, () => [EXPORT_TIP]))}
        onClick={exportBackup}
      >
        导出备份
      </button>
      <label class="bev" data-act="backup-import" {...tipHandlers(tipOf('导入备份', undefined, () => [IMPORT_TIP]))}>
        导入备份
        <input type="file" accept=".json,application/json" hidden onChange={(e) => open(e, p.onImported)} />
      </label>
      {note.value ? <p class="note backup-note">{note.value}</p> : null}
    </>
  );
}
