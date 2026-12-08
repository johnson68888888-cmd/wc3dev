// Wave banner: a big title across the screen when a wave starts (night waves in blood red), fading out on its own.
import { signal } from '@preact/signals';
import type { JSX } from 'preact';

interface Banner {
  /** a new id restarts the CSS animation */
  id: number;
  title: string;
  sub: string;
  night: boolean;
}
const banner = signal<Banner | null>(null);
let ids = 0;

/** Shows the banner (replacing one still up). */
export function showBanner(title: string, sub: string, night: boolean): void {
  banner.value = { id: ++ids, title, sub, night };
}

export function WaveBanner(): JSX.Element | null {
  const b = banner.value;
  if (!b) return null;
  return (
    <div
      key={b.id}
      id="wave-banner"
      class={b.night ? 'night' : ''}
      role="status"
      onAnimationEnd={() => {
        if (banner.value?.id === b.id) banner.value = null;
      }}
    >
      <strong>{b.title}</strong>
      <small>{b.sub}</small>
    </div>
  );
}
