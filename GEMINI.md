# Project Memory & Delivery Rules (`D:\w3cdev`)

Follow `CLAUDE.md` and `docs/rules/*` for all code/test/doc standards, plus these project-specific delivery rules:

## Post-Task Delivery Workflow (Required After Every Completed Task)

1. **Verify**: Run `npm run check` (Biome + TypeScript + `tsconfig.sim.json` + knip + Vitest) and ensure it exits 0.
2. **Rebuild Web Bundle**: Run `npm run build` so `dist/bastion3d.html` is up to date.
3. **Update Standalone Tauri Desktop Client** (whenever `games/bastion3d` changed):
   - Copy `dist/bastion3d.html` to `games/bastion3d/src-tauri/web/index.html`.
   - Run `cargo build --release --features tauri/custom-protocol` in `games/bastion3d/src-tauri`.
     (`--features tauri/custom-protocol` is mandatory so the exe embeds offline HTML instead of `localhost:5173`.)
   - Copy `games/bastion3d/src-tauri/target/release/bastion3d-desktop.exe` to `dist/尸潮孤城-Tauri.exe`.
   - Desktop shortcut `C:\Users\Admin\Desktop\尸潮孤城 3D.lnk` points directly to `dist/尸潮孤城-Tauri.exe`.
4. **Commit & Push to GitHub**:
   - Stage changes (keep `dist/` and `games/bastion3d/src-tauri/{target,web,gen}/` ignored via `.gitignore`).
   - Commit with a clear message and push to `origin/main` (fetch/merge `origin/main` cleanly first if remote moved).
