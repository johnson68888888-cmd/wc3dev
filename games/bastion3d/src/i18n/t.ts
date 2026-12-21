// The game's t`…` / tr(): core text lookup with the English tables registered before any module builds its text.
import { addTable } from '@wc3dev/core';
import { EN } from './en/index.ts';

addTable('en', EN);

export type { Lang } from '@wc3dev/core';
export { currentLang, LANG_NAMES, LANGS, saveLang, t, tr } from '@wc3dev/core';
