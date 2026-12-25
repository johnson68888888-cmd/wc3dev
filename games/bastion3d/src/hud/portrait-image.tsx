// HUD owns the portrait socket. The lazy WebGPU engine mounts its one shared canvas here.
import type { JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { hasPortrait, type PortraitKey } from '../data/portraits.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { type TipContent, tipHandlers } from './tooltip.tsx';

const files = import.meta.glob<string>('../assets/legion/*.jpg', {
  eager: true,
  import: 'default',
  query: '?url',
});
/** Still pictures of the horde's legion by model id, shown until the live portrait has its model. */
const stills = new Map(Object.entries(files).map(([file, url]) => [file.slice(file.lastIndexOf('/') + 1, -4), url]));
export const portraitSlot: { host: HTMLSpanElement | null; key: PortraitKey | null } = { host: null, key: null };

export function PortraitImage({ icon, model = icon }: { icon: IconName; model?: string }): JSX.Element {
  const ref = useRef<HTMLSpanElement>(null);
  const animated = hasPortrait(model);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !animated) return;
    portraitSlot.host = el;
    portraitSlot.key = model as PortraitKey;
    return () => {
      if (portraitSlot.host !== el) return;
      portraitSlot.host = null;
      portraitSlot.key = null;
      el.replaceChildren();
    };
  }, [model, animated]);
  const still = stills.get(model);
  return (
    <>
      {still ? <img class="ic" alt="" src={still} /> : <Icon name={icon} />}
      {animated && <span class="face-slot" ref={ref} aria-hidden="true" />}
    </>
  );
}

export function GroupPortrait({ icon, tip }: { icon: IconName; tip?: () => TipContent }): JSX.Element | null {
  if (!hasPortrait(icon) && !stills.has(icon)) return null;
  return (
    <div class="portrait well" {...(tip ? tipHandlers(tip) : {})}>
      <PortraitImage icon={icon} />
    </div>
  );
}
