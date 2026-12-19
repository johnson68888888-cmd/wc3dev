// Windows desktop client: builds the game, hands the page and its models to Tauri and writes dist/尸潮孤城-Tauri.exe.
// Usage: npm run desktop   (needs cargo)
import { execSync } from 'node:child_process';
import { copyFileSync, cpSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const dist = (file: string): string => path.join(ROOT, 'dist', file);
const tauri = path.join(ROOT, 'games/bastion3d/src-tauri');
const run = (command: string, cwd: string): Buffer => execSync(command, { cwd, stdio: 'inherit' });

run('npm run build', ROOT);
// emptied first: every file in web/ ends up inside the exe
rmSync(path.join(tauri, 'web'), { recursive: true, force: true });
cpSync(dist('models'), path.join(tauri, 'web/models'), { recursive: true });
copyFileSync(dist('bastion3d.html'), path.join(tauri, 'web/index.html'));
// without custom-protocol the exe opens the dev server instead of the page inside it
run('cargo build --release --features tauri/custom-protocol', tauri);
const exe = dist('尸潮孤城-Tauri.exe');
copyFileSync(path.join(tauri, 'target/release/bastion3d-desktop.exe'), exe);
console.log(`${exe}: ${(statSync(exe).size / 1e6).toFixed(1)} MB`);
