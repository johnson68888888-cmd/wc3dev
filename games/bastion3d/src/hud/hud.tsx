// HUD root: top bar, bottom console (minimap | selection | command card), overlays; refreshes the live parts.

import { type JSX, render } from 'preact';
import { HUD } from '../data/view.ts';
import { AiPanel } from '../dev/ai-panel.tsx';
import { domainWatch } from '../fx/domain-watch.ts';
import { t } from '../i18n/t.ts';
import { alertEdgeUpdate } from '../minimap/alert-edge.ts';
import { minimapInit, minimapUpdate } from '../minimap/minimap.ts';
import { CalamityWatch, FiendBars } from './calamity-panel.tsx';
import { CommandCard } from './command-card.tsx';
import { EndScreen } from './end-screen.tsx';
import { FollowBadge } from './follow-badge.tsx';
import { GameMenu } from './game-menu.tsx';
import { HeroDock } from './hero-dock.tsx';
import { Hint } from './hint.tsx';
import { MapLoadingScreen } from './map-loading.tsx';
import { MiniOps } from './mini-ops.tsx';
import { MsgLog } from './msg-log.tsx';
import { BossBar, FoundBaseBanner, LootBanner, SelBox, StreakBadge } from './overlays.tsx';
import { ReclaimButton } from './reclaim-button.tsx';
import { ReplayBar } from './replay-bar.tsx';
import { Menu } from './screens.tsx';
import { SelPanel } from './sel-panel.tsx';
import { applyPalette } from './settings-pages.tsx';
import { hudSignature } from './signature.ts';
import { refresh, tick } from './state.ts';
import { Technology, TechnologyOverlay } from './technology.tsx';
import { Toasts } from './toast.tsx';
import { Tooltip } from './tooltip.tsx';
import { TopBar } from './top-bar.tsx';
import { watchZoom } from './ui-zoom.ts';
import { WaveBanner } from './wave-banner.tsx';
import { BossChoice } from './wish-panel.tsx';

function Hud(): JSX.Element {
  return (
    <>
      <TopBar />
      {import.meta.env.DEV && location.hash === '#ai' && <AiPanel />}
      <FoundBaseBanner />
      <HeroDock />
      <CalamityWatch />
      <div id="mid" class="hud">
        <BossBar />
        <FiendBars />
        <Toasts />
      </div>
      <StreakBadge />
      <LootBanner />
      <BossChoice />
      <MsgLog />
      <WaveBanner />
      <Hint />
      <ReplayBar />
      <FollowBadge />
      <ReclaimButton />
      <div id="console" class="hud frame">
        <div class="mini-wrap well">
          <MiniOps />
          <canvas id="mini" width={HUD.miniPx} height={HUD.miniPx} aria-label={t`小地图，点击移动视角，右键下令`} />
        </div>
        <Technology />
        <SelPanel />
        <CommandCard />
      </div>
      <SelBox />
      <TechnologyOverlay />
      <Tooltip />
      <Menu />
      <EndScreen />
      <GameMenu />
      <MapLoadingScreen />
    </>
  );
}

export function mountHud(root: HTMLElement): void {
  watchZoom();
  applyPalette();
  render(<Hud />, root);
  minimapInit(root.querySelector('#mini') as HTMLCanvasElement);
}

let wait = 0;
let seen = 0;
let seenTick = -1;
/** Per frame: the minimap redraws on its own timer; every `HUD.refreshS` the rest re-renders if its signature
 *  changed. A `refresh()` from elsewhere renders a state the last signature never saw, so the next sample re-renders
 *  even on an equal signature (a change undone within one sample would stay on screen otherwise). */
export function hudUpdate(dt: number): void {
  minimapUpdate(dt);
  alertEdgeUpdate();
  wait -= dt;
  if (wait > 0) return;
  wait = HUD.refreshS;
  domainWatch();
  const sig = hudSignature();
  if (sig === seen && tick.value === seenTick) return;
  seen = sig;
  refresh();
  seenTick = tick.value;
}
