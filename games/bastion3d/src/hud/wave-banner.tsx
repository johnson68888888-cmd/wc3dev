// Wave warning: when night falls, a brush title in blood red across the middle (the night's elite kinds under it)
// inside a slowly breathing dark red vignette; it fades out on its own. The boss's phases use the same layer.
import { signal } from '@preact/signals';
import { Fragment, type JSX } from 'preact';

export interface BannerText {
  kicker: string;
  title: string;
  /** elite kinds, shown in brush between red diamonds */
  elites: readonly string[];
  filler: string;
  /** good news: gold instead of blood */
  won?: boolean;
}
/** a new id restarts the CSS animation */
const banner = signal<(BannerText & { id: number }) | null>(null);
let ids = 0;

/** Shows the warning (replacing one still up). */
export function showBanner(t: BannerText): void {
  banner.value = { ...t, id: ++ids };
}

/** Cancel an obsolete warning when the fight has already started at the hive. */
export function clearBanner(): void {
  banner.value = null;
}

export function WaveBanner(): JSX.Element | null {
  const b = banner.value;
  if (!b) return null;
  return (
    <div
      key={b.id}
      id="wave-banner"
      class={b.won ? 'won' : undefined}
      role="status"
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget && banner.value?.id === b.id) banner.value = null;
      }}
    >
      <i class="vig" />
      <div class="wb">
        <small class="kick">{b.kicker}</small>
        <strong>{b.title}</strong>
        <p class="elites">
          {b.elites.map((n, i) => (
            <Fragment key={n}>
              {i > 0 && <i class="dia" />}
              <span>{n}</span>
            </Fragment>
          ))}
          {b.filler && <small>{b.filler}</small>}
        </p>
      </div>
    </div>
  );
}
