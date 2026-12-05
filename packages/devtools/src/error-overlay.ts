// On-page error report (phones have no devtools): uncaught errors, rejections and a load timeout into one element.
declare global {
  interface Window {
    __ready?: boolean;
    __noWebGPU?: boolean;
  }
}

/** The text shown for an uncaught error event. */
export function errorText(ev: Pick<ErrorEvent, 'message' | 'type' | 'filename' | 'lineno'>): string {
  const where = ev.filename ? `\n${ev.filename}:${ev.lineno}` : '';
  return `错误：${ev.message || ev.type}${where}`;
}

/** The text shown for an unhandled promise rejection (stack when there is one). */
export function rejectionText(reason: unknown): string {
  const e = reason as { stack?: string; message?: string } | null;
  return `错误：${e?.stack ?? e?.message ?? String(reason)}`;
}

/** Readable on any game's background; fixed so a game's own CSS needs no rule for it. */
const STYLE =
  'position:fixed;inset:30% 16px auto;z-index:10;margin:0;padding:14px;background:#2a0f0a;color:#f0e4d8;' +
  'border:1px solid #803020;border-radius:8px;font:13px/1.5 ui-monospace,monospace;white-space:pre-wrap';

/** Shown when the load runs long; removed again if the first frame comes after all (slow phones, software GL). */
export const SLOW_LOAD_NOTE = '加载较慢，仍在继续；长时间无响应请刷新页面。';

/**
 * Appends each uncaught error / rejection to a `<pre id="err">` box (created on the first report), and a slow-load
 * note while `window.__ready` is not set after `loadTimeoutMs` (unless WebGPU is missing: shown elsewhere).
 * Call it from the first module the entry imports, so errors while the other modules build the world are caught too.
 */
export function errorOverlay(loadTimeoutMs: number): void {
  let el: HTMLElement | null = null;
  const show = (msg: string): void => {
    if (!el) {
      el = document.createElement('pre');
      el.id = 'err';
      el.style.cssText = STYLE;
      document.body.append(el);
    }
    el.textContent += `${msg}\n`;
  };
  const unshow = (msg: string): void => {
    if (!el) return;
    el.textContent = (el.textContent ?? '').replace(`${msg}\n`, '');
    if (el.textContent) return;
    el.remove();
    el = null;
  };
  window.addEventListener('error', (ev) => show(errorText(ev)));
  window.addEventListener('unhandledrejection', (ev) => show(rejectionText(ev.reason)));
  setTimeout(() => {
    if (window.__ready || window.__noWebGPU) return;
    show(SLOW_LOAD_NOTE);
    const poll = setInterval(() => {
      if (!window.__ready) return;
      clearInterval(poll);
      unshow(SLOW_LOAD_NOTE);
    }, 500);
  }, loadTimeoutMs);
}
