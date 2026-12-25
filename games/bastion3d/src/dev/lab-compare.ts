// Compare the two neutral meshes in the same orbit, at the same animation phase and play speed.
import type { CanyonStage } from './canyon-stage.ts';

export function button(host: HTMLElement, text: string, run: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.textContent = text;
  b.type = 'button';
  b.onclick = () => {
    b.blur();
    run();
  };
  host.append(b);
  return b;
}

/** A button that stays pressed while what it stands for is on. */
export function toggle(host: HTMLElement, text: string, first: boolean, set: (on: boolean) => void): void {
  let on = first;
  const b = button(host, text, () => {
    on = !on;
    b.setAttribute('aria-pressed', String(on));
    set(on);
  });
  b.setAttribute('aria-pressed', String(on));
}

export function compareBar(host: HTMLElement, stage: CanyonStage): { sync(): void; toggle(): void } {
  const versions = document.createElement('div');
  versions.title = '按 V 对比，保留镜头和动作进度';
  host.append(versions);
  const low = button(versions, '优化版', () => set(false));
  const high = button(versions, '原版', () => set(true));
  low.setAttribute('aria-keyshortcuts', 'V');
  high.setAttribute('aria-keyshortcuts', 'V');
  const count = document.createElement('span');
  count.title = '当前展品的三角面，含装配武器和重复构件，不含场景、阴影和特效';
  versions.append(count);
  function sync() {
    versions.hidden = !stage.group.visible;
    low.setAttribute('aria-pressed', String(!stage.original));
    high.setAttribute('aria-pressed', String(stage.original));
    count.textContent = `${stage.triangles.toLocaleString('zh-CN')} 面`;
  }
  function set(original: boolean) {
    stage.compare(original);
    sync();
  }
  return { sync, toggle: () => set(!stage.original) };
}
