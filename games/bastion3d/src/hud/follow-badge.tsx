// Small 跟随 badge while the camera follows the selection (camera-follow.ts).
import type { JSX } from 'preact';
import { following } from '../render/camera-follow.ts';

export function FollowBadge(): JSX.Element | null {
  if (!following.value) return null;
  return (
    <div id="follow-badge" class="hud frame" role="status">
      跟随
    </div>
  );
}
