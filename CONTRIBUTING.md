# 开发流程与规则

新加入先读：[`docs/HANDOFF.md`](docs/HANDOFF.md)（交接：架构、各系统、已知问题、未完成设计）→ 本文（流程）→
[`CLAUDE.md`](CLAUDE.md)（代码规则，AI 会话每次自动加载，细则在 `docs/rules/`；人也按它写）。

## 1. 环境

```
npm install
npm run dev      # bastion3d 开发服务器
npm run check    # 提交前必跑：Biome + tsc + knip + Vitest，全部通过只输出一行
```

需要最新版 Node（CI 用 `node-version: latest`）。没有 WebGPU 的机器在地址后加 `#webgl`。

## 2. 分支与 PR

- 人工贡献：**不直接推 main**。每件事开一个分支（名字说明内容，如 `trial-rules`、`claude/soldier-flinch`），一个 PR 只做一件事。
- 推分支后**开 PR 才会跑 CI**（只推分支不触发）。
- 合并方式：**Squash merge**，标题沿用 PR 标题并带编号（`… (#60)`），`git log` 一行一个功能。
  标题格式：`<范围>: <改了什么>`，如 `bastion3d: zombies flinch when hit`、`CI: …`、`figure: …`；英文。
- PR 描述写清改了什么、为什么、怎么验证的（跑了哪些测试、playtest 结果、截图）。
- **CI 绿了就可以合并**，不需要人工批准（仓库没有分支保护，规则靠自觉 + CI）。合并后删分支。
- 合并前先 rebase 到最新 main；DESIGN.md、STATUS.md 是高频冲突文件，冲突时两边内容都保留。
- 代码质量 / 性能审计（Claude 云端会话）只读，不开 PR；规则和发现在分支 `claude/audit-cloud`，发现以卡片进 main。
  流程和提 PR 前的自查清单见 [`docs/AUDIT.md`](docs/AUDIT.md)。

### AI 卡片流程（与上面的 PR 流程并行）

AI 会话走卡片流水线，不开 PR：每张卡一个分支 `card/<卡号>`，卡内自检门槛是 `npm run check`；通过后由流水线本地合并
（`Merge card/<卡号>`）到 main，再由部署卡推送 main，不经 PR。上面的分支 / PR / squash 规则面向人工贡献者。
两条流程共用 main 和同一个 CI。

### 远端门禁（执行机）

`bash scripts/gate/remote.sh <命令>`：设了 `GATE_REMOTE=<名>=<ssh>[,…]` 时，把检出同步到最闲的执行机，在
`scripts/gate/linux.Dockerfile` 建的镜像里跑命令（`npm run check` / `bench` / `build`），输出实时回传，退出码即命令的；
没设或为空就原样在本机跑。执行机连不上 / 全忙时打 `REMOTE_FALLBACK` 回落本机（`GATE_REMOTE_FALLBACK=fail` 改为 rc 75）。
执行机不装任何东西，只用 docker；依赖全走局域网缓存。其余变量见脚本文件头；改脚本后跑 `bash scripts/gate/remote-sched-selftest.sh`（末行 `REMOTE_SCHED_OK`）。

执行机有核显（`/dev/dri/renderD128`）时，只把设备交给容器：`--device /dev/dri --group-add <宿主机 render 组 gid>`，
宿主机不加组、不装浏览器。容器里自动设 `PERF=1`（Playwright 走 `scripts/browser.ts` 的 realGPU 预设、跑 `@perf` 用例）
和 `PERF_ADAPTER`（默认 `intel gen-12lp`，`GATE_REMOTE_GPU_ADAPTER` 可改）；适配器不符或是 fallback 时 `@perf` 用例直接失败。
例：`GATE_REMOTE=… bash scripts/gate/remote.sh npx playwright test @perf`
（先 `npm run build`，或设 `GATE_REMOTE_PRE='npm run build'`）。

e2e 分片：`bash scripts/gate/e2e-shards.sh [playwright 参数…]` 用 `remote.sh --idle` 取空闲执行机，每台一个
`--shard=i/N`（各自先 `npm run build`，不含 `@perf`），blob 报告取回本机合并：终端出一份 line 报告，HTML 在
`playwright-report/`，各分片日志在 `test-results/shards/`；退出码只有一个，任一分片失败或没跑成即非 0
（无空闲机 / 分片没能远端跑 rc 75，不回落本机）。`GATE_E2E_SHARDS` 限制分片数。

## 3. CI 结构

| 工作流 | 何时跑 | 内容 | 耗时 |
|---|---|---|---|
| `.github/workflows/ci.yml` | 每个 PR、main 推送 | `npm run check` + `npm run bench` + `npm run build` | ≈ 1 分钟，**合并门槛** |
| `.github/workflows/e2e.yml` | 合并到 main 后、每天、手动 | Playwright 浏览器测试，按 spec 分 4 组并行 | ≈ 6–7 分钟 |
| `.github/workflows/pages.yml` | main 推送 | 构建 `dist/` 并发布 GitHub Pages | ≈ 1 分钟 |

- **PR 上看不到 e2e 结果**。e2e 在 main 上失败会自动开一个 `e2e-failure` issue，下次通过自动关闭。
  看到这个 issue 优先修。改动碰到界面、操作、存档、加载、渲染时，合并前在本地先跑相关的 spec：
  `npm run build && npx playwright test games/bastion3d/e2e/<文件>`（云端：
  `PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test ... --trace off`）。
- 新增 e2e spec 文件要加进 `e2e.yml` 的某个分组，否则 `scripts/rules.test.ts` 会失败。
- `npm run bench` 有时间和内存分配预算，超了 CI 失败：说明热路径变慢或开始分配内存，按 bug 处理
  （见 `docs/rules/performance.md`），不要放宽预算了事。

## 4. dist 不提交

- `dist/` 在 `.gitignore` 里，由 `pages.yml` 在 main 上现场构建发布。本地 `npm run build` 只用于自测。
- 老分支如果还带着 dist 改动，合 main 时冲突用 `git rm -r --cached dist` 解决。

### 离线桌面客户端（Tauri，Windows）

`games/bastion3d` 改动后在用户的 Windows 机器上重建 `dist/尸潮孤城-Tauri.exe`（云端没有 Windows 工具链，只编译测试
Rust）：`npm run build`，把 `dist/bastion3d.html` 复制成 `games/bastion3d/src-tauri/web/index.html`，在
`games/bastion3d/src-tauri` 运行 `cargo build --release --features tauri/custom-protocol`（必须带这个 feature，exe 才会内嵌
离线页面而不是连 `localhost:5173`），再把 `target/release/bastion3d-desktop.exe` 复制成 `dist/尸潮孤城-Tauri.exe`。

## 5. 平衡验证

- 改了**波次、僵尸、塔、士兵、经济**的数值或规则，必须跑：`npm run playtest -- --seeds 1-8`
  （脚本玩家按简单 / 普通 / 困难 / 噩梦整局对战，约 40 秒），把结果表贴进 PR 描述，并更新 `docs/STATUS.md` 的 Numbers。
- 目标基线：简单、普通、困难稳定能赢，噩梦约三成胜率。偏离基线要在 PR 里说明是有意的。
- `playtest.test.ts` 在 check 里跑一整局简单难度，打不完就失败。

## 6. 代码约定（摘要，全文见 CLAUDE.md 和 `docs/rules/`）

- **数值只放 `data/*.ts`**；改了数值同步改 `games/bastion3d/DESIGN.md`（`design.test.ts` 会核对）。
- **改状态只通过命令**（`commands.ts`）；模拟代码不碰 DOM / three，不用 `Math.random` / `Date.now`，随机数用种子流。
- **特效、音效、UI 由表现层消费事件产生**，模拟里不调用它们。
- 每条玩法规则一个 Vitest 测试，放在代码旁（`*.test.ts`），期望值从数据表读。
- 文件 ≤ 300 行、函数 ≤ 50 行、行宽 120（Biome 强制）；每个源文件第一行一句话说明用途。
- 文件索引 `docs/CODEMAP.md` 由 `npm run codemap` 生成，不入库、不手改；每个源文件第一行的用途注释就是索引内容（测试检查）。
- 着色器只用 TSL；热路径（每帧 / 每步）不分配内存；不新增渲染管线前先看能否复用材质。
- 改存档结构升 `SAVE_VERSION`；改传承记录结构考虑升传承版本。
- 语言：界面文字、DESIGN.md、本文和交接文档用中文；代码、注释、提交信息、README（包）、`docs/notes` 用英文。
- 文档和代码同一个 PR 更新；`docs/STATUS.md` 只写现状，只在改动让它写的内容变了时更新。
- 开工先 `npm outdated`，依赖保持最新（大版本升级的 API 变化记进 `docs/notes/<库>.md`）。

## 7. 常用调试

- 地址 hash：`#perf` 性能面板、`#webgl` WebGL 2 后端、`#nodraw` 只跑逻辑、
  `#debug=path` 寻路调试层（格子、流场箭头、士兵路径、悬停格代价）、`#test` / `#test-quick` 浏览器内自测。
- 控制台：`__gallery()` 全部模型、`__zshow()` 僵尸近景、`__view(x, z, 距离)` 固定镜头、`await __shot("名字")` 截图。
- 性能：`npm run alloc -- bastion3d`（每帧分配）、`npm run alloc:sim`（每步分配）、`npm run loadtime -- dist/bastion3d.html`。
- 复现 bug：同种子 + 命令记录可以回放到同一状态（`stateHash()`）。
