# 交接：bastion3d 界面改成最终稿（未完成，分支 `ui-final-wip`）

任务原话要点：按 `docs/rules/ui-style.md`（以规范为准）和 `docs/ui-style/*.webp` 最终稿，把登录器、加载界面、对局操作面板
（含波次预警）、人物面板、建筑面板（含驻军栏）、物品与商店改成最终稿；只做电脑尺寸，手机端代码保留且要能用。
验收：全部测试 + 类型检查；真显卡在本机尺寸和 1280×800 / 1920×1080 / 2560×1440 / 3840×2160 各截一套放
`shots\ui-final\<分辨率>\`；帧率和加载时间不能变差；提 PR，检查通过后合进 main，重新打包 Tauri exe 并确认能进游戏。
中途遇到合并冲突或检查失败就停下来告诉用户，不要推送到 main。

## 本机（第一标准）

4096×2160 显示器，Windows 缩放 200 %（CSS 视口 2048×1080，DPR 2），AMD Radeon RX 9070 XT。

## 已完成（都在这个分支的提交里）

- 缩放：`src/hud/ui-zoom.ts`（+ 测试）。桌面窗口 HUD zoom = max(0.55, 窗口高/1080) × 界面缩放偏好；CSS px 已含 DPR，
  不会重复放大。DPR × zoom > 1.25 时图标用 2 倍图集（`assets/icons/2x/`），城堡背景用 srcset 1×/2×（`castle-bg.tsx`）。
  参数在 `data/view.ts` 的 `UI_ZOOM`。
- 字体随包发布：`style/fonts.css`、`assets/fonts/`，重新生成子集的方法见 `docs/notes/fonts.md`。
  发布的字体只回退到正文字体（`base.css` 的 `--f-*`），避免首帧读取宋体或楷体的大文件。
- 人物 / 士兵 / 僵尸 / 建筑共用一个面板组件 `sel-card.tsx`，数据来自 `sel-stats.ts`。编队用 `unit-panel.tsx` 的
  GroupPanel，驻军栏在 `garrison-col.tsx`，状态图标在 `status-row.tsx` + `style/status.css`（绿框增益、红框减益、
  金框光环，扇形剩余时间、秒数、层数），提示框统一用 `tooltip.tsx` + `style/tooltip.css`。
- 波次预警：`present-logic.ts nightWarning` → `wave-banner.tsx` + `style/banner.css`（毛笔字暗血红标题、骨白精英
  名、暗红暗角 2.4 秒只改 opacity 呼吸，reduced-motion 下关掉）。「开始战役」按钮在 `style/go.css`。
- 登录器：`screens.tsx` Sidebar + `style/launcher-nav.css`；加载界面：`map-loading.tsx`。
- 数据：`data/status.ts` 增加 kind / from / cure 字段，新增建筑状态 fire、repair；箭塔护甲等用游戏真实数据。
- 截图用例：`e2e/ui-final.spec.ts`（`@perf`，场景搭建在 `e2e/ui-scenes.ts`），已加进 `.github/workflows/e2e.yml`。
- 手机竖屏登录器被新导航撑乱的问题已在 `style/launcher-phone.css` 修复（「开始战役」回到屏幕内）。

## 检查现状

- `npm run check`：只有 `scripts/wasm.test.ts` 失败，改动前就有，只在 Windows 上出现
  （`scripts/wasm-hash.ts` 用 `path.join` 拼出反斜杠路径），CI 在 Linux 上应能通过。
- e2e（软件渲染，`npx playwright test games/bastion3d/e2e`）：34 个跑过一轮有 3 个失败。
  - settings 缩放用例、hero 技能用例：已按新界面更新，单独重跑通过。
  - **`controls.spec.ts` 的 “touch: pan, pinch, …” 仍失败**：在 `touchOrders` 里点 `#idle-dock [data-act="allsol"]`
    后 `sel.units.size` 为 0。已确认点击坐标正好落在按钮上（elementFromPoint 命中 `.dock-btn`），原因未查明。
    下一步先在改动前的 main 上跑同一个用例，确认它原本是否能过。注意 worktree 里 vite 输出到仓库根的
    `dist/`，不是 worktree 自己的 `dist/`。
- 修完后要把 e2e 全部重跑一遍。

## 性能（真显卡，2048×1080@2，各 3 次；对照是改动前 main 的构建）

| 项 | 改前 | 改后 |
|---|---|---|
| 对局帧率（自动画质） | 48.8 | 49.0 |
| 开始 → 进入对局 | ≈ 8.58 s | ≈ 8.61 s（噪声内） |
| 登录器就绪（中位数） | 136 ms | ≈ 165 ms |

- 登录器慢约 30 ms：单文件从 2.5 MB 涨到 4.0 MB（2 倍图约 0.7 MB、字体约 0.25 MB），加上本机装的
  Noto Sans SC（正文字体，17 MB 可变字体）加载较慢。把 2 倍图压到 q80 只省 17 %，不值得。
  这一项需要用户决定能否接受。
- 测帧率的坑：测试脚本用 `page.click('#b-start')` 时鼠标会停在按钮位置，进对局后正好落在 3D 画面上，触发悬停
  拾取，帧率会低约 1 %。要用 `page.evaluate(() => document.getElementById('b-start').click())`，不移动鼠标。
- 测量脚本都是临时脚本（session scratchpad，没进仓库）。思路：Playwright 真显卡（realGPU 参数）打开
  `dist/bastion3d.html`，等 `__ready`，点开始，等 `SESSION.started`，`__dbg.scale.pin(2)` 固定画质后数
  `renderer.info.frame`。登录器耗时用 CDP `Performance.getMetrics` / tracing 拆分。

## 剩下的步骤

1. 修好 touch 用例，全部 e2e 重跑。
2. `npm run build`，然后 `PERF=1 npx playwright test games/bastion3d/e2e/ui-final` 重截 5 套图（约 3.5 分钟），
   和最终稿逐张对比。最后一轮 2048×1080@2 截图已看过，各面板正常。
3. 开 PR → CI 通过 → squash 合并进 main（冲突或失败就停下告诉用户）。
4. 重新打包 exe：`dist/bastion3d.html` → `games/bastion3d/src-tauri/web/index.html`，在 src-tauri 下运行
   `cargo build --release --features tauri/custom-protocol`，产物复制为 `dist/尸潮孤城-Tauri.exe`。
   验证时不要点用户的真实桌面：用 PrintWindow 截窗口，用 PostMessage 往 `Chrome_RenderWidgetHostHWND` 发点击。
   exe 窗口只有在前台时才渲染。
5. 告诉用户结果，包括登录器慢约 30 ms 这一项。

## 注意

- Playwright 一律从仓库根目录运行；在 `games/bastion3d` 下运行会找不到配置，页面没有 WebGPU，只显示
  「需要最新版浏览器」。
- `docs/HANDOFF_frost_knight.md` 是用户自己的未跟踪文件，**不要提交**，也不要在它还在工作区时运行
  `npm run fix` 或 `node scripts/wrap-long.ts`（会把它重新换行）。跑 `npm run check` 前先把它移出仓库，跑完立刻
  移回，并核对 sha1 是否为 `ad6c91077ba8b813e260c3b75b150ed4e856156e`。
- 规则测试：文件 ≤ 300 行，每行 ≤ 120 字符，函数 ≤ 50 行；游戏的 css / tsx 里同一个十六进制颜色写两次会失败；
  Biome 开了 `--error-on-warnings`，选择器顺序要避开 noDescendingSpecificity；knip 不允许有未使用的导出。
