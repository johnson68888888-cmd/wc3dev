# 开发流程与规则

新加入先读：[`docs/HANDOFF.md`](docs/HANDOFF.md)（交接：架构、各系统、已知问题、未完成设计）→ 本文（流程）→
[`CLAUDE.md`](CLAUDE.md)（代码规则，AI 会话每次自动加载，细则在 `docs/rules/`；人也按它写）。

## 1. 环境

```
npm install
npm run dev      # bastion3d 开发服务器
npm run check:quick  # 改动中随时跑：同 check，但不跑整局长测试
npm run loadtime:client # 量桌面客户端 exe 的加载时间（用单独的数据目录，不碰玩家存档）
npm run loadtime # 改了着色器、材质、模型或启动代码，合并前在真显卡上跑：量加载时间，超过上限报错
npm run shots    # 改了界面或美术，合并前在真显卡上跑：固定场景截图和基准图逐张比，约半分钟
npm run check:native # Godot 版改动合并前必跑（几秒）：源码规则、scripts/ 里的 Godot 测试、文档；Rust 测试另跑
npm run check    # 只在修网页版严重问题时跑：Biome + tsc + knip + Vitest，全部通过只输出一行；上次通过后没变的测试自动跳过，-- --all 全跑
```

需要最新版 Node（CI 用 `node-version: "*"` 加 `check-latest`）。没有 WebGPU 的机器在地址后加 `#webgl`。

## 2. 分支与 PR

- 人工贡献：**不直接推 main**。每件事开一个分支（名字说明内容，如 `trial-rules`、`claude/soldier-flinch`），一个 PR 只做一件事。
- 推分支后**开 PR 才会跑 Godot 版的检查**（只推分支不触发）。网页版的测试不自动跑（见第 3 节）。
- 合并方式：**Squash merge**，标题沿用 PR 标题并带编号（`… (#60)`），`git log` 一行一个功能。
  标题格式：`<范围>: <改了什么>`，如 `bastion3d: zombies flinch when hit`、`CI: …`、`figure: …`；英文。
- PR 描述写清改了什么、为什么、怎么验证的（跑了哪些测试、playtest 结果、截图）。
- **Godot 版的检查绿了就可以合并**，不需要人工批准（仓库没有分支保护，规则靠自觉 + CI）。合并后删分支。
- 合并前先 rebase 到最新 main；设计文档（`games/bastion3d/design/`）、STATUS.md 是高频冲突文件，冲突时两边内容都保留。
- 提 PR 前的代码质量 / 性能自查清单见 [`docs/AUDIT.md`](docs/AUDIT.md)（云端审计已停用），待修问题和排期见
  [`docs/bastion3d_review_and_roadmap.md`](docs/bastion3d_review_and_roadmap.md)。

## 3. CI 结构

| 工作流 | 何时跑 | 内容 | 耗时 |
|---|---|---|---|
| `.github/workflows/native-tools.yml` | 每个 PR、main 推送 | `npm run check:native`：源码规则、排版、`scripts/` 里的 Godot 测试、文档 | ≈ 2 分钟 |
| `.github/workflows/native.yml` | 碰到 Godot 版规则、网页版源码或公共包的 PR 和 main 推送 | `native/bastion` 的 Rust 规则测试、排版、Godot 接口能否编译，几台机器同时跑；同样的文件通过过就跳过，手动跑则全部重来 | ≈ 2 分半，跳过时 1 分钟内 |
| `.github/workflows/native-speed.yml` | 碰到 Godot 版规则的 PR 和 main 推送、每周、手动 | 同一台机器上和旧版本打同样三场仗，单步慢 10% 以上就红；旧版本能用 main 上次编好的就不再编 | ≈ 3 到 4 分钟 |
| `.github/workflows/art.yml` | 碰到美术原件或模型的 PR 和 main 推送 | 美术原件目录齐全、模型贴图没有撕裂 | ≈ 5 分钟 |
| `.github/workflows/ci.yml` | **只手动** | 网页版：`npm run check`、`npm run build`、`npm run bench`、`packages/kernels` 的 Rust 测试 | ≈ 6 分钟 |
| `.github/workflows/e2e.yml` | **只手动** | 网页版：Playwright 浏览器测试，按 spec 分 7 组并行 | ≈ 10 分钟，有时更久 |

- **网页版的测试 2026-12-31 起不再自动跑**（用户定：只测 Godot 版）。要跑时在 GitHub 的 Actions 页选 `ci` 或 `e2e`，
  点 Run workflow 选分支；或者 `gh workflow run ci.yml --ref <分支>`。要恢复自动，把两个文件 `on:` 下的触发条件加回来。

- e2e 在 main 上手动跑失败会自动开一个 `e2e-failure` issue，下次通过自动关闭。修网页版严重问题时，碰到界面、操作、存档、
  加载、渲染，合并前在本地先跑相关的 spec：`npm run build && npx playwright test games/bastion3d/e2e/<文件>`（云端：
  `PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test ... --trace off`）。
- 本地有显卡的机器用真显卡、6 个浏览器并行跑 e2e（全量约 1 分钟）；`SOFT_GL=1` 改回 CI 的软件渲染、单浏览器（约 11 分钟）。
- 新增 e2e spec 文件要加进 `e2e.yml` 的某个分组，否则 `scripts/rules.test.ts` 会失败。
- `npm run bench` 有时间和内存分配预算，超了 CI 失败：说明热路径变慢或开始分配内存，按 bug 处理
  （见 `docs/rules/performance.md`），不要放宽预算了事。

## 4. dist 不提交

- `dist/` 在 `.gitignore` 里。本地 `npm run build` 出的 `dist/bastion3d.html` 和 `dist/models/`（模型）用来自测和打包 exe。
  网页要读旁边的模型，双击打开不行，用 `npm run preview` 在浏览器里看。
- 老分支如果还带着 dist 改动，合 main 时冲突用 `git rm -r --cached dist` 解决。

### 离线桌面客户端（Tauri，Windows）

`games/bastion3d` 改动后在用户的 Windows 机器上重建 `dist/尸潮孤城-Tauri.exe`（云端没有 Windows 工具链，只编译测试
Rust）：`npm run desktop`（`scripts/desktop.ts`）。它先 build，把变了的网页和模型放进
`src-tauri/web/`，再编译 exe；网页和模型都打进 exe，发给玩家的仍是一个文件。改了游戏约 14 秒；什么都没变约 2 秒，
exe 原样不动，玩家的着色器缓存也就不作废。

## 5. 平衡验证

- 改了**波次、僵尸、塔、士兵、经济**的数值或规则，必须跑：`npm run playtest -- --seeds 1-8`
  （脚本玩家按简单 / 普通 / 困难 / 噩梦整局对战，约 40 秒），把结果表贴进 PR 描述，并更新 `docs/STATUS.md` 的 Numbers。
- 目标基线：简单、普通、困难稳定能赢，噩梦约三成胜率。偏离基线要在 PR 里说明是有意的。
- `playtest.test.ts` 在 check 里跑一整局简单难度，打不完就失败。

### 普通难度掉落普查

在仓库根目录运行下面的 PowerShell 命令。三位英雄分别跑种子 1、2、4、5，表格按生成的装备统计，
含自动分解的物品。脚本玩家不花材料，因此材料取对局结束时的背包数量。日常检查只跑铸铁守卫种子 5。

```powershell
$env:LOOT_CENSUS = '1'
try { npx vitest run loot-census.test.ts -t "full loot census" --silent=false }
finally { Remove-Item Env:LOOT_CENSUS }
```

在 Bash 下运行 `LOOT_CENSUS=1 npx vitest run loot-census.test.ts -t "full loot census" --silent=false`。

## 6. 代码约定（摘要，全文见 CLAUDE.md 和 `docs/rules/`）

- **数值只放 `data/*.ts`**；改了数值同步改设计文档（`games/bastion3d/DESIGN.md` 是目录，正文在 `design/`；`design.test.ts` 等会核对）。
- **改状态只通过命令**（`commands.ts`）；模拟代码不碰 DOM / three，不用 `Math.random` / `Date.now`，随机数用种子流。
- **特效、音效、UI 由表现层消费事件产生**，模拟里不调用它们。
- 每条玩法规则一个 Vitest 测试，放在代码旁（`*.test.ts`），期望值从数据表读。
- 文件 ≤ 300 行、函数 ≤ 50 行、行宽 120（Biome 强制）；每个源文件第一行一句话说明用途。
- 文件索引 `docs/CODEMAP.md` 由 `npm run codemap` 生成，不入库、不手改；每个源文件第一行的用途注释就是索引内容（测试检查）。
- 着色器只用 TSL；热路径（每帧 / 每步）不分配内存；不新增渲染管线前先看能否复用材质。
- 改存档结构升 `SAVE_VERSION`；改传承记录结构考虑升传承版本。
- 语言：界面文字、设计文档（DESIGN.md 和 `design/`）、本文和交接文档用中文；代码、注释、提交信息、README（根目录和包）、`docs/notes` 用英文。
- 文档和代码同一个 PR 更新；`docs/STATUS.md` 只写现状，只在改动让它写的内容变了时更新。
- 开工先 `npm outdated`，依赖保持最新（大版本升级的 API 变化记进 `docs/notes/<库>.md`）。

## 7. 常用调试

- 地址 hash：`#perf` 性能面板、`#webgl` WebGL 2 后端、`#nodraw` 只跑逻辑、
  `#debug=path` 寻路调试层（格子、流场箭头、士兵路径、悬停格代价）、`#test` / `#test-quick` 浏览器内自测。
- 控制台：`__gallery()` 全部模型、`__zshow()` 僵尸近景、`__view(x, z, 距离)` 固定镜头、`await __shot("名字")` 截图。
- 性能：`npm run alloc -- bastion3d`（每帧分配）、`npm run alloc:sim`（每步分配）、`npm run loadtime`（真显卡，点开始到进图的时间，超限报错）。
- 复现 bug：同种子 + 命令记录可以回放到同一状态（`stateHash()`）。
