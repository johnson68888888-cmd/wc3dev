// Settings 操作 and 机制 tabs: structured two-column help reference and rule cards inside the fixed settings window.
import type { JSX } from 'preact';
import { cameraHelpLines, commandHelpLines } from './hotkeys.ts';
import { rulesHelpLines } from './rules-help.ts';

export function HelpTab(): JSX.Element {
  return (
    <div class="set-cols">
      <section class="set-card">
        <h4>镜头控制</h4>
        <ul class="help-list">
          {cameraHelpLines().map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </section>
      <section class="set-card">
        <h4>指令与编队</h4>
        <ul class="help-list">
          {commandHelpLines().map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function RulesTab(): JSX.Element {
  return (
    <div class="rules-grid">
      {rulesHelpLines().map((l) => {
        const i = l.indexOf('：');
        return (
          <div key={l} class="rule-card">
            {i > 0 ? (
              <>
                <b>{l.slice(0, i)}</b>
                <span>{l.slice(i + 1)}</span>
              </>
            ) : (
              l
            )}
          </div>
        );
      })}
    </div>
  );
}
