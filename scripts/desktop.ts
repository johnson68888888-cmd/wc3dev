// Windows desktop client: builds the game, hands the page and its models to Tauri and writes dist/尸潮孤城-Tauri.exe.
// Usage: npm run desktop   (needs cargo)
import { execSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const dist = (file: string): string => path.join(ROOT, 'dist', file);
const tauri = path.join(ROOT, 'games/bastion3d/src-tauri');
const run = (command: string, cwd: string): Buffer => execSync(command, { cwd, stdio: 'inherit' });

run('npm run build', ROOT);
/** Copies a file unless the target has the same bytes: an untouched file keeps cargo from building again, and an
 *  untouched exe keeps the player's shader cache (shader_cache.rs empties it for a new one). */
function update(from: string, to: string): void {
  if (existsSync(to) && statSync(to).size === statSync(from).size && readFileSync(to).equals(readFileSync(from)))
    return;
  copyFileSync(from, to);
}
const web = (file: string): string => path.join(tauri, 'web', file);
mkdirSync(web('models'), { recursive: true });
const models = readdirSync(dist('models'));
// every file in web/ ends up inside the exe
for (const old of readdirSync(web('models'))) if (!models.includes(old)) rmSync(web(`models/${old}`));
for (const m of models) update(dist(`models/${m}`), web(`models/${m}`));
update(dist('bastion3d.html'), web('index.html'));
// without custom-protocol the exe opens the dev server instead of the page inside it
run('cargo build --release --features tauri/custom-protocol', tauri);
const exe = dist('尸潮孤城-Tauri.exe');
update(path.join(tauri, 'target/release/bastion3d-desktop.exe'), exe);
console.log(`${exe}: ${(statSync(exe).size / 1e6).toFixed(1)} MB`);
