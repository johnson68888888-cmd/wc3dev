// Run a test without touching the desktop: the window is borderless, never takes the keyboard and draws at 4K beside
// the screens. Usage from the repository root: node native/bastion/tools/quiet.mjs <game.exe> [engine args] -- qa <dir>
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const [game, ...rest] = process.argv.slice(2);
if (!game) throw Error('Name the game to run.');
const at = rest.indexOf('--path');
const beside = path.join(path.dirname(game), 'BastionGodot');
const folder = at >= 0 ? rest[at + 1] : fs.existsSync(beside) ? beside : path.dirname(game);
const file = path.join(folder, 'override.cfg');
const size = ['width', 'height'].map((side) => `window/size/window_${side}_override=64`);
const start = ['no_focus=true', 'initial_position_type=0', 'borderless=true'].map((s) => `window/size/${s}`);
// The engine reads this file at launch. It must be gone afterwards, or the player's own window would stay hidden.
fs.writeFileSync(file, `[display]\n${[...start, ...size].join('\n')}\n`, { flag: 'wx' });
try {
  const r = spawnSync('node', ['experiments/godot-siege/exclusive.mjs', game, ...rest], {
    stdio: 'inherit',
    windowsHide: true,
  });
  if (r.error) throw r.error;
  process.exitCode = r.status ?? 1;
} finally {
  fs.unlinkSync(file);
}
