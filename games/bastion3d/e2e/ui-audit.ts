// The checks of ui-audit.spec.ts: layout (overlap, cut off, off screen, text cut off), hover feedback, choosers (the
// chosen mark moves on a click and looks chosen) and the command card's spacing. Each adds findings; none throws.
import type { Page } from '@playwright/test';
import { nextFrames } from '../../../e2e-utils.ts';

/** base.css: --chosen-ink, --unchosen (brighter in the menus: launcher-play.css), --trim */
const CHOSEN_INK = 'rgb(240, 207, 146)';
const UNCHOSEN_INK = { hud: 'rgb(140, 132, 117)', menu: 'rgb(172, 162, 143)' };
const TRIM = 'rgb(184, 149, 90)';
const CONTROLS = 'button, a[href], input, select, summary, [role="tab"]';
const CHOOSER = ':is(fieldset, nav, [role="tablist"], [role="group"])';

export interface Finding {
  screen: string;
  kind: string;
  what: string;
}
export const findings: Finding[] = [];
export const add = (screen: string, kind: string, what: string): number => findings.push({ screen, kind, what });

export interface Ctl {
  name: string;
  box: { l: number; t: number; r: number; b: number };
  /** the first clipping box (overflow hidden / clip) that does not hold the whole control: its class */
  cutBy: string;
  textCut: boolean;
}

/** Marks the visible controls under `root` with data-audit="i" and reads their boxes. */
function readControls(page: Page, root: string): Promise<Ctl[]> {
  return page.evaluate(
    ([root, sel]) => {
      const inside = (a: DOMRect, p: DOMRect): boolean =>
        a.left >= p.left - 1 && a.top >= p.top - 1 && a.right <= p.right + 1 && a.bottom <= p.bottom + 1;
      // a scroller is fine (the control scrolls into view); a hidden overflow cuts it
      const ancestors = (e: Element): Element[] => {
        const out: Element[] = [];
        for (let p = e.parentElement; p; p = p.parentElement) out.push(p);
        return out;
      };
      const overflow = (p: Element): string => {
        const s = getComputedStyle(p);
        return `${s.overflowX} ${s.overflowY}`;
      };
      const cutBy = (e: Element, r: DOMRect): string => {
        const p = ancestors(e).find((a) => overflow(a) !== 'visible visible');
        if (!p || /auto|scroll/.test(overflow(p))) return '';
        return inside(r, p.getBoundingClientRect()) ? '' : `.${p.className}`;
      };
      const name = (e: HTMLElement): string => {
        const id = [e.id, e.dataset.act, e.dataset.tab, e.dataset.key].find(Boolean) ?? '';
        const t = (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 20);
        return `${e.tagName.toLowerCase()} ${id || e.getAttribute('class') || ''} 「${t}」`;
      };
      const textCut = (e: HTMLElement): boolean =>
        e.tagName === 'BUTTON' &&
        !!e.textContent?.trim() &&
        getComputedStyle(e).overflow !== 'visible' &&
        e.scrollWidth > e.clientWidth + 1;
      for (const e of document.querySelectorAll('[data-audit]')) e.removeAttribute('data-audit');
      const scope = document.querySelector(root) ?? document.body;
      const shown = (e: HTMLElement): boolean =>
        e.getBoundingClientRect().width > 1 &&
        e.getBoundingClientRect().height > 1 &&
        e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
      const els = [...scope.querySelectorAll<HTMLElement>(sel)].filter(shown);
      return els.map((e, i) => {
        e.dataset.audit = String(i);
        const r = e.getBoundingClientRect();
        return {
          name: name(e),
          box: { l: r.left, t: r.top, r: r.right, b: r.bottom },
          cutBy: cutBy(e, r),
          textCut: textCut(e),
        };
      });
    },
    [root, CONTROLS] as const,
  );
}

/** Overlap, cut off, off screen and text cut off for the controls under `root`; returns them (marked for hovers). */
export async function layout(page: Page, screen: string, root: string): Promise<Ctl[]> {
  const cs = await readControls(page, root);
  const view = page.viewportSize() ?? { width: 0, height: 0 };
  for (const [i, a] of cs.entries()) {
    for (const b of cs.slice(i + 1)) {
      const w = Math.min(a.box.r, b.box.r) - Math.max(a.box.l, b.box.l);
      const h = Math.min(a.box.b, b.box.b) - Math.max(a.box.t, b.box.t);
      // a control inside another (a slot's button) covers it whole: not an overlap
      const nested = w >= Math.min(a.box.r - a.box.l, b.box.r - b.box.l) - 1;
      if (w > 2 && h > 2 && !nested) add(screen, 'overlap', `${a.name} × ${b.name} (${w | 0}×${h | 0})`);
    }
    if (a.box.l < -1 || a.box.t < -1 || a.box.r > view.width + 1 || a.box.b > view.height + 1)
      add(screen, 'off-screen', a.name);
    if (a.cutBy) add(screen, 'cut', `${a.name} by ${a.cutBy}`);
    if (a.textCut) add(screen, 'text-cut', a.name);
  }
  return cs;
}

const LOOK = [
  'color',
  'backgroundImage',
  'backgroundColor',
  'boxShadow',
  'borderColor',
  'outlineStyle',
  'filter',
  'opacity',
  'transform',
  'textDecorationLine',
].map((key) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`));
/** A control that a redraw took away fails the test soon instead of using up its whole time. */
const GONE = { timeout: 5000 };
/** Read all resting controls together, then just the hovered control after each mouse move. */
const looks = (page: Page, indices: number[]) =>
  page.evaluate(
    ([indices, keys]) =>
      indices.map((i) => {
        const e = document.querySelector<HTMLButtonElement>(`[data-audit="${i}"]`);
        if (!e) throw new Error(`Control ${i} disappeared during hover audit`);
        const disabled = e.disabled || e.getAttribute('aria-disabled') === 'true';
        // Fields have system hover feedback and chosen options keep their chosen look.
        const skip = e.matches(
          '[aria-pressed="true"], [aria-selected="true"], .chosen, select, input:not([type=button])',
        );
        const s = getComputedStyle(e);
        return { disabled, skip, look: keys.map((k) => s.getPropertyValue(k)).join('|') };
      }),
    [indices, LOOK] as const,
  );

type Pt = { x: number; y: number };
const hasTip = (): boolean => {
  const t = document.getElementById('tip');
  return !!t && !t.hidden && !!t.textContent?.trim();
};

/** A disabled control still explains why in #tip under the mouse (docs/rules/ui-style.md). */
async function disabledTip(page: Page, screen: string, c: Ctl, park: Pt, at: Pt): Promise<void> {
  await page.mouse.move(park.x, park.y);
  await page
    .waitForFunction(() => document.getElementById('tip')?.hidden !== false, null, { timeout: 500 })
    .catch(() => {});
  await page.mouse.move(at.x, at.y);
  const shown = await page
    .waitForFunction(hasTip, null, { timeout: 600 })
    .then(() => true)
    .catch(() => false);
  if (!shown) add(screen, 'disabled-no-tip', c.name);
}

/** Each enabled control changes its look under the mouse; disabled controls show why in #tip. */
export async function hovers(page: Page, screen: string, cs: readonly Ctl[]): Promise<void> {
  const park = { x: 2, y: (page.viewportSize()?.height ?? 800) / 2 };
  await page.mouse.move(park.x, park.y);
  const rest = await looks(page, [...cs.keys()]);
  for (const [i, c] of cs.entries()) {
    const before = rest[i];
    const at = { x: (c.box.l + c.box.r) / 2, y: (c.box.t + c.box.b) / 2 };
    if (before.disabled) {
      await disabledTip(page, screen, c, park, at);
      continue;
    }
    if (before.skip) continue;
    await page.mouse.move(at.x, at.y);
    if ((await looks(page, [i]))[0].look !== before.look) continue;
    const el = page.locator(`[data-audit="${i}"]`);
    const over = await el.evaluate(
      (e, p) => {
        const top = document.elementFromPoint(p.x, p.y);
        return !top || e.contains(top) ? '' : `${top.tagName.toLowerCase()}#${top.id}.${top.className}`;
      },
      at,
      GONE,
    );
    add(screen, 'no-hover', over ? `${c.name} (covered by ${over})` : c.name);
  }
  await page.mouse.move(park.x, park.y);
}

/** Marks the options of every chooser under `root` data-chooser="group.option"; returns each group's size. */
const markChoosers = (page: Page, root: string): Promise<number[]> =>
  page.evaluate(
    ([root, chooser]) => {
      for (const e of document.querySelectorAll('[data-chooser]')) e.removeAttribute('data-chooser');
      const sets = new Map<Element, HTMLElement[]>();
      const scope = document.querySelector(root) ?? document.body;
      for (const b of scope.querySelectorAll<HTMLButtonElement>(
        `${chooser} .bev:is([aria-pressed], [aria-selected])`,
      )) {
        if (!b.checkVisibility() || b.disabled || b.getAttribute('aria-disabled') === 'true') continue;
        const g = b.closest(chooser) as Element;
        sets.set(g, [...(sets.get(g) ?? []), b]);
      }
      const groups = [...sets.values()].filter((o) => o.length >= 2);
      for (const [g, opts] of groups.entries()) for (const [i, b] of opts.entries()) b.dataset.chooser = `${g}.${i}`;
      return groups.map((o) => o.length);
    },
    [root, CHOOSER] as const,
  );

interface OptLook {
  key: string;
  on: boolean;
  color: string;
  /** what an unchosen option should show here */
  dim: string;
  shadow: string;
  label: string;
}
const groupLooks = (page: Page, g: number): Promise<OptLook[]> =>
  page.locator(`[data-chooser^="${g}."]`).evaluateAll(
    (bs, ink) =>
      bs.map((b) => {
        const s = getComputedStyle(b);
        return {
          key: (b as HTMLElement).dataset.chooser ?? '',
          on: (b.getAttribute('aria-pressed') ?? b.getAttribute('aria-selected')) === 'true',
          color: s.color,
          dim: b.closest('#menu, #game-menu') ? ink.menu : ink.hud,
          shadow: s.boxShadow,
          label: (b.textContent ?? '').trim().slice(0, 16),
        };
      }),
    UNCHOSEN_INK,
  );

/** The chosen option alone is `key`, and chosen / unchosen options look it (the mouse rests off them). */
function checkGroup(screen: string, looks: readonly OptLook[], key: string): void {
  const on = looks.filter((l) => l.on).map((l) => l.label);
  const want = looks.find((l) => l.key === key)?.label;
  if (on.length !== 1 || on[0] !== want) add(screen, 'chooser', `「${want}」 clicked, chosen now ${on.join(', ')}`);
  for (const l of looks) {
    if (l.on && (l.color !== CHOSEN_INK || !l.shadow.includes(TRIM)))
      add(screen, 'chosen-look', `「${l.label}」 ${l.color} ${l.shadow.slice(0, 60)}`);
    if (!l.on && l.color !== l.dim) add(screen, 'unchosen-look', `「${l.label}」 ${l.color}`);
  }
}

/** Clicks the last unchosen option of every chooser under `root` (then the chosen one back). */
export async function choosers(page: Page, screen: string, root: string): Promise<void> {
  const sizes = await markChoosers(page, root);
  for (const g of sizes.keys()) {
    const looks = await groupLooks(page, g);
    const was = looks.find((l) => l.on)?.key;
    const target = looks.findLast((l) => !l.on)?.key;
    if (!target) continue;
    await page.locator(`[data-chooser="${target}"]`).click();
    await page.mouse.move(2, 400);
    await nextFrames(page, 2);
    checkGroup(screen, await groupLooks(page, g), target);
    if (was) await page.locator(`[data-chooser="${was}"]`).click();
  }
}

/** The icon and all state marks, including key caps, must stay within the command button. */
export async function cardSpacing(page: Page, screen: string): Promise<void> {
  const issues = await page.evaluate(() => {
    const mark = (b: Element) => {
      if (b.matches('[data-act="talentOpen"]')) return '.talent-plus';
      if (b.matches('[data-state="locked"] [data-act="talentInfo"]')) return '.talent-lock';
      return '.ic';
    };
    return [...document.querySelectorAll('#card button')].flatMap((b) => {
      const name = b.getAttribute('aria-label');
      // Fort actions share one illustration. A skill upgrade shares its cast icon and adds a text plus.
      const fort = b.closest('.fort-card');
      const learn = b.matches('[data-act="learn"]');
      if (fort && !b.textContent?.trim()) return ['missing fort action label'];
      if (learn && b.textContent?.trim() !== '+') return [`${name} missing plus`];
      const host = (learn ? b.closest('.skill-slot') : fort) ?? b;
      const icon = mark(b);
      if (!host.querySelector(icon)) return [`${name} missing icon`];
      const r = host.getBoundingClientRect();
      return [...host.querySelectorAll(`${icon},.k,.badge,.pips,.cd b,.auto-border`)].flatMap((el) => {
        const a = el.getBoundingClientRect();
        const gap = Math.min(a.left - r.left, a.top - r.top, r.right - a.right, r.bottom - a.bottom);
        return gap < -0.5 || !a.width || !a.height ? [`${name} ${el.getAttribute('class')} outside button`] : [];
      });
    });
  });
  for (const issue of issues) add(screen, 'card-bounds', issue);
}

/** Inset bars (unit health strips, the training queue's progress) end inside their box at full: as far from the
 *  right edge as they start from the left. */
export async function bars(page: Page, screen: string): Promise<void> {
  const over = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('#console .hpb, #console .queue .bar')].flatMap((b) => {
      const box = b.parentElement?.getBoundingClientRect();
      const r = b.getBoundingClientRect();
      if (!box || r.width === 0) return [];
      const gap = box.right - r.right - (r.left - box.left);
      return gap < -0.5 ? [`${b.className} overshoots by ${(-gap).toFixed(1)} px`] : [];
    }),
  );
  for (const w of over) add(screen, 'bar', w);
}
