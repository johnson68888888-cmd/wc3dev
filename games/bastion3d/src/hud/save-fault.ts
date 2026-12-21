// What a failed save or load tells the player: the real cause (storage refused, full, old or broken save, disk error).
import type { SaveFault } from '@wc3dev/core';
import { t } from '../i18n/t.ts';

const CAUSE: Record<SaveFault['problem'], string> = {
  unavailable: t`浏览器不允许本地存储（隐私窗口或嵌入的页面）`,
  full: t`存储空间不足`,
  none: t`没有存档`,
  version: t`存档来自旧版本游戏，无法读取`,
  broken: t`存档文件已损坏`,
  error: t`读写出错`,
};

/** The message for fault f of a save (`load` false) or a load; an error carries what the storage reported. */
export function saveFaultText(f: SaveFault, load: boolean): string {
  if (load && f.problem === 'none') return CAUSE.none;
  const head = load ? t`读档失败` : t`存档失败`;
  const detail = f.problem === 'error' && f.detail ? t`：${f.detail}` : '';
  return t`${head}：${CAUSE[f.problem]}${detail}`;
}
