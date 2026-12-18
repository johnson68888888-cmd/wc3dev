// Quick slots are local preferences. Appending a favorite preserves the existing hotkeys.
import { PREFS, setPref } from '../app/prefs.ts';
import { cancelPlace, place } from '../buildings/place.ts';
import { BUILD_LIMIT, type BuildChoice } from '../data/build-tabs.ts';
import { BDEF } from '../data/buildings.ts';
import { buildTab, msg } from './state.ts';
import { hideTip } from './tooltip.tsx';

export function favoriteHint(key: BuildChoice): string {
  return PREFS.buildFavorites.includes(key) ? '右键移出常用' : '右键加入常用';
}

export function toggleFavorite(key: BuildChoice): void {
  const old = PREFS.buildFavorites;
  const remove = old.includes(key);
  if (!remove && old.length >= BUILD_LIMIT) {
    msg('常用已满，请先移出一项', 'warn');
    return;
  }
  hideTip();
  if (remove && buildTab.value === '常用' && place.key === key) cancelPlace();
  setPref('buildFavorites', remove ? old.filter((k) => k !== key) : [...old, key]);
  msg(BDEF[key].name + (remove ? '已移出常用' : '已加入常用'));
}
