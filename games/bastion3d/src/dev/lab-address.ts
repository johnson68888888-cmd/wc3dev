// The lab page and the exhibit that the address names.
import { LAB_INDEX } from '../data/lab-index.ts';
import { LAB_PAGES, type LabPage } from '../data/lab-pages.ts';

/** What the address asks for. */
export const askedName = (): string => decodeURIComponent(location.hash.slice(1));
/** The page that shows `name`. */
export const pageOf = (name: string): LabPage =>
  (Object.keys(LAB_PAGES) as LabPage[]).find((p) => LAB_PAGES[p] === (LAB_INDEX[name] ?? name)) ?? 'human';
