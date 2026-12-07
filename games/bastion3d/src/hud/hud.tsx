// HUD root: mounts every HUD piece and refreshes the live parts a few times a second.
import { type JSX, render } from 'preact';
import { HUD } from '../data/view.ts';
import { minimapInit, minimapUpdate } from '../minimap.ts';
import { BuildBar } from './build-bar.tsx';
import { GroupBar } from './group-bar.tsx';
import { BossBar, Messages, SelBox, Tip, TouchConfirm } from './overlays.tsx';
import { EndScreen, Menu } from './screens.tsx';
import { SelPanel } from './sel-panel.tsx';
import { refresh } from './state.ts';
import { TopBar } from './top-bar.tsx';

function Hud(): JSX.Element {
  return (
    <>
      <TopBar />
      <BossBar />
      <Messages />
      <div id="bottom" class="hud">
        <GroupBar />
        <SelPanel />
        <BuildBar />
        <canvas id="mini" width={HUD.miniPx} height={HUD.miniPx} aria-label="小地图，点击移动视角，右键下令" />
      </div>
      <SelBox />
      <TouchConfirm />
      <Tip />
      <Menu />
      <EndScreen />
    </>
  );
}

export function mountHud(root: HTMLElement): void {
  render(<Hud />, root);
  minimapInit(root.querySelector('#mini') as HTMLCanvasElement);
}

let wait = 0;
/** Per frame: the minimap redraws on its own timer, the rest re-renders every `HUD.refreshS`. */
export function hudUpdate(dt: number): void {
  minimapUpdate(dt);
  wait -= dt;
  if (wait > 0) return;
  wait = HUD.refreshS;
  refresh();
}
