// On-page error report (the exe has no devtools): uncaught errors, rejections and a load timeout into one element.
import { t } from '@wc3dev/core';

declare global {
  interface Window {
    __ready?: boolean;
    __noWebGPU?: boolean;
  }
}

/** The text shown for an uncaught error event. */
export function errorText(ev: Pick<ErrorEvent, 'message' | 'type' | 'filename' | 'lineno'>): string {
  const where = ev.filename ? `\n${ev.filename}:${ev.lineno}` : '';
  return t`错误：${ev.message || ev.type}${where}`;
}

/** The text shown for an unhandled promise rejection (stack when there is one). */
export function rejectionText(reason: unknown): string {
  const e = reason as { stack?: string; message?: string } | null;
  return t`错误：${e?.stack ?? e?.message ?? String(reason)}`;
}

export const COPY_LABEL = t`复制报告`;
export const COPIED_LABEL = t`已复制`;

/** Readable on any game's background; fixed so a game's own CSS needs no rule for it. */
const STYLE =
  'position:fixed;inset:30% 16px auto;z-index:10;margin:0;padding:14px;background:#2a0f0a;color:#f0e4d8;' +
  'border:1px solid #803020;border-radius:8px;font:13px/1.5 ui-monospace,monospace;white-space:pre-wrap;' +
  'overflow-wrap:anywhere;max-height:60vh;overflow:auto';

/** Shown when the load runs long; removed again if the first frame comes after all (slow machines, software GL). */
export const SLOW_LOAD_NOTE = t`加载较慢，仍在继续；长时间无响应请刷新页面。`;

/**
 * Appends each uncaught error / rejection to a `<pre id="err">` box (created on the first report), and a slow-load
 * note while `window.__ready` is not set after `loadTimeoutMs` (unless WebGPU is missing: shown elsewhere).
 * With `context` (a game's reproduction data, e.g. seed and recent commands) the box also shows its text under the
 * errors and a 复制报告 button that copies errors + context.
 * Call it from the first module the entry imports, so errors while the other modules build the world are caught too.
 */
export function errorOverlay(loadTimeoutMs: number, context?: () => string): void {
  let el: HTMLElement | null = null;
  let button: HTMLButtonElement | null = null;
  let msgs = '';
  let errored = false;
  const report = (): string => {
    if (!context || !errored) return msgs;
    let ctx: string;
    try {
      ctx = context();
    } catch (e) {
      ctx = t`报告生成失败：${(e as Error).message}`;
    }
    return `${msgs}\n${ctx}\n`;
  };
  const render = (): void => {
    if (!el) {
      el = document.createElement('pre');
      el.id = 'err';
      el.style.cssText = STYLE;
      document.body.append(el);
    }
    el.textContent = report();
    if (!context || !errored) return;
    if (!button) {
      button = document.createElement('button');
      button.textContent = COPY_LABEL;
      button.onclick = () => {
        const text = report();
        void navigator.clipboard.writeText(text).then(() => {
          if (button) button.textContent = COPIED_LABEL;
        });
      };
    }
    el.append(button);
  };
  const show = (msg: string, isError = true): void => {
    msgs += `${msg}\n`;
    if (isError) errored = true;
    render();
  };
  const unshow = (msg: string): void => {
    if (!el) return;
    msgs = msgs.replace(`${msg}\n`, '');
    if (msgs) {
      render();
      return;
    }
    el.remove();
    el = null;
    button = null;
  };
  window.addEventListener('error', (ev) => show(errorText(ev)));
  window.addEventListener('unhandledrejection', (ev) => show(rejectionText(ev.reason)));
  setTimeout(() => {
    if (window.__ready || window.__noWebGPU) return;
    show(SLOW_LOAD_NOTE, false);
    const poll = setInterval(() => {
      if (!window.__ready) return;
      clearInterval(poll);
      unshow(SLOW_LOAD_NOTE);
    }, 500);
  }, loadTimeoutMs);
}
