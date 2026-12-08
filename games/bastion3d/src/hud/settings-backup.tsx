// 备份 buttons of the settings pane: export the prefs and the legacy record to a file, import one back.
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { exportBackup, importBackup } from '../backup.ts';

const note = signal('');

async function open(e: Event, done: () => void): Promise<void> {
  const input = e.currentTarget as HTMLInputElement;
  const f = input.files?.[0];
  input.value = '';
  if (!f) return;
  note.value = importBackup(await f.text()) || '已导入';
  if (note.value === '已导入') done();
}

/** 导出 / 导入: `onImported` runs after a backup was applied. */
export function BackupButtons(p: { onImported: () => void }): JSX.Element {
  return (
    <>
      <button type="button" class="bev" data-act="backup-export" onClick={exportBackup}>
        导出备份
      </button>
      <label class="bev" data-act="backup-import">
        导入备份
        <input type="file" accept=".json,application/json" hidden onChange={(e) => open(e, p.onImported)} />
      </label>
      <p class="note">备份含全部设置、最佳成绩和传承存档（碎片、仓库、天赋、图鉴、成就）；导入会覆盖当前的。</p>
      {note.value ? <p class="note">{note.value}</p> : null}
    </>
  );
}
