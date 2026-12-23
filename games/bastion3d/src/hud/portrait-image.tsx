// HUD owns the portrait socket. The lazy WebGPU engine mounts its one shared canvas here.
import type { JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { PORTRAITS, type PortraitKey } from '../data/portraits.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { type TipContent, tipHandlers } from './tooltip.tsx';

const files = import.meta.glob<string>(['../assets/legion/*.jpg', '../assets/tide/*.jpg'], {
  eager: true,
  import: 'default',
  query: '?url',
});
/** Still pictures by model id: the horde's legion and the sunken court. */
const stills = new Map(Object.entries(files).map(([file, url]) => [file.slice(file.lastIndexOf('/') + 1, -4), url]));
export const portraitSlot: { host: HTMLSpanElement | null; key: PortraitKey | null } = { host: null, key: null };

export function PortraitImage({ icon, model = icon }: { icon: IconName; model?: string }): JSX.Element {
  const ref = useRef<HTMLSpanElement>(null);
  const animated = Object.hasOwn(PORTRAITS, model);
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
  if (still) return <img class="ic" alt="" src={still} />;
  return (
    <>
      <Icon name={icon} />
      {animated && <span class="face-slot" ref={ref} aria-hidden="true" />}
    </>
  );
}

export function GroupPortrait({ icon, tip }: { icon: IconName; tip?: () => TipContent }): JSX.Element | null {
  if (!Object.hasOwn(PORTRAITS, icon) && !stills.has(icon)) return null;
  return (
    <div class="portrait well" {...(tip ? tipHandlers(tip) : {})}>
      <PortraitImage icon={icon} />
    </div>
  );
}
