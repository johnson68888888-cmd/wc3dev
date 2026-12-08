// Toast stack under the top bar (#msgs): newest at the bottom, a x2 counter on merged repeats, fading out.
import type { JSX } from 'preact';
import { isFading, toasts } from './toast.ts';

export function Toasts(): JSX.Element {
  const now = performance.now();
  return (
    <div id="msgs" class="hud" role="status">
      {toasts.value.map((t) => (
        <div key={t.id} class={`msg ${t.cls}`} style={isFading(t, now) ? { opacity: 0 } : undefined}>
          {t.text}
          {t.count > 1 && <b class="xn"> ×{t.count}</b>}
        </div>
      ))}
    </div>
  );
}
