// How every lab page is found one's way in: the menu of pages by side, and a page's own exhibits on named shelves.
import { LAB_PAGE, LAB_PAGES, LAB_SIDES } from '../data/lab-pages.ts';
import { button } from './lab-compare.ts';

/** The menu of all lab pages, which lie beside this one, down the left edge. */
export function pageLinks(root: HTMLElement): void {
  const menu = document.createElement('menu');
  for (const [side, pages] of Object.entries(LAB_SIDES)) {
    const title = document.createElement('b');
    title.textContent = side;
    menu.append(title);
    for (const key of pages) {
      const a = document.createElement('a');
      a.textContent = LAB_PAGES[key];
      if (key === LAB_PAGE) a.setAttribute('aria-current', 'page');
      else a.href = `./${encodeURIComponent(LAB_PAGES[key])}.html`;
      menu.append(a);
    }
  }
  const tip = document.createElement('small');
  tip.textContent = '拖动旋转　滚轮缩放\n← → 换展品　空格暂停\nR 重置　H 隐藏';
  menu.append(tip);
  root.append(menu);
}

export interface Shelf<T> {
  name: string;
  items: readonly T[];
}
/** Two rows of buttons: the shelves, and what stands on the open one. Returns what marks the exhibit in view. */
export function shelfButtons<T extends { name: string }>(
  nav: HTMLElement,
  shelves: readonly Shelf<T>[],
  choose: (item: T) => void,
): (now: T) => void {
  const tabs = document.createElement('div');
  tabs.className = 'lab-tabs';
  nav.append(tabs);
  tabs.hidden = shelves.length < 2;
  const rows = shelves.map(({ name, items }) => {
    const row = document.createElement('div');
    const tab = button(tabs, name, () => choose(items[0]));
    const buttons = items.map((item) => button(row, item.name, () => choose(item)));
    nav.append(row);
    return { items, row, tab, buttons };
  });
  return (now) => {
    for (const { items, row, tab, buttons } of rows) {
      const open = items.includes(now);
      row.hidden = !open || (items.length < 2 && !tabs.hidden);
      tab.setAttribute('aria-pressed', String(open));
      for (const [i, b] of buttons.entries()) b.setAttribute('aria-pressed', String(items[i] === now));
    }
  };
}
