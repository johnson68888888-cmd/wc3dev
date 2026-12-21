// Message log panel: the last HUD.msgLogMax messages with game time; a line with a position jumps the camera.
import type { JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { t } from '../i18n/t.ts';
import { camFocus } from '../render/camera.ts';
import { focusGame } from './actions.ts';
import { mmss } from './format.ts';
import { hotkey } from './hotkeys.ts';
import { Icon } from './icons/icon.tsx';
import { logAt, type Msg, msgLogOpen, msgLogSize, msgLogVersion, pressed } from './state.ts';
import { hideTip, tipHandlers, tipOf } from './tooltip.tsx';

export function toggleMsgLog(): void {
  msgLogOpen.value = !msgLogOpen.value;
}

function Line({ m }: { m: Msg }): JSX.Element {
  const body = (
    <>
      <small class="num">{mmss(m.t)}</small> {m.text}
    </>
  );
  const { x, z } = m;
  if (x === undefined || z === undefined) return <div class={`ml ${m.cls}`}>{body}</div>;
  return (
    <button
      type="button"
      class={`ml jump ${m.cls}`}
      {...tipHandlers(tipOf(t`点击跳转到发生地点`))}
      onClick={() => {
        camFocus(x, z);
        focusGame();
      }}
    >
      {body}
    </button>
  );
}

/** The log panel, oldest line at the top, scrolled to the newest. */
export function MsgLog(): JSX.Element | null {
  msgLogVersion.value;
  const box = useRef<HTMLDivElement>(null);
  const open = msgLogOpen.value;
  useLayoutEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  });
  if (!open) return null;
  const lines: JSX.Element[] = [];
  for (let i = 0; i < msgLogSize(); i++) lines.push(<Line key={logAt(i).id} m={logAt(i)} />);
  return (
    <div id="msglog" class="hud frame" ref={box}>
      {lines.length ? lines : <div class="ml">{t`暂无消息`}</div>}
    </div>
  );
}

/** Top bar button. */
export function MsgLogButton(): JSX.Element {
  return (
    <button
      type="button"
      class="tbtn bev ctl-icon"
      aria-label={t`消息记录`}
      {...tipHandlers(() => ({ rich: { title: t`消息记录`, hotkey: hotkey('msgLog') } }))}
      aria-pressed={pressed(msgLogOpen.value)}
      onClick={() => {
        hideTip();
        toggleMsgLog();
        focusGame();
      }}
    >
      <Icon name="control:messages" />
    </button>
  );
}
