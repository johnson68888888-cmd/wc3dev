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

/**
 * Unhides `el` and appends each uncaught error / rejection to it, and a timeout note when `window.__ready` is not
 * set after `loadTimeoutMs` (unless WebGPU is missing: that message is shown elsewhere). Call it from the first
 * module the entry imports, so errors while the other modules build the world are caught too.
 */
export function errorOverlay(el: HTMLElement, loadTimeoutMs: number): void {
  const show = (msg: string): void => {
    el.hidden = false;
    el.textContent += `${msg}\n`;
  };
  window.addEventListener('error', (ev) => show(errorText(ev)));
  window.addEventListener('unhandledrejection', (ev) => show(rejectionText(ev.reason)));
  setTimeout(() => {
    if (!window.__ready && !window.__noWebGPU) show('加载超时，请刷新页面。');
  }, loadTimeoutMs);
}
