# 浏览器 3D 游戏 demo（Three.js WebGPU）

全部画面由代码生成：没有贴图文件，也没有外部模型。

> **新接手开发先读**：[`docs/HANDOFF.md`](docs/HANDOFF.md)（交接：架构、各系统、已知问题、未完成设计）和
> [`CONTRIBUTING.md`](CONTRIBUTING.md)（分支 / PR 流程、CI、平衡验证、代码约定）。

开发规则见 [`CLAUDE.md`](CLAUDE.md)，当前进度见 [`docs/STATUS.md`](docs/STATUS.md)，文件索引见 `npm run codemap`（生成 `docs/CODEMAP.md`）。

| 目录 | 内容 |
|---|---|
| `games/bastion3d/` | 尸潮孤城 3D：殖民地生存 + 尸潮塔防，3000 只僵尸同屏。设计文档见 `games/bastion3d/DESIGN.md` |
| `games/boss/` | 程序化 boss 模型展示 |
| `games/_template/` | 新游戏模板（`npm run new-game <名字>` 从它生成） |
| `packages/` | 共享包：core、input、render、procgeo、kit、figure、brute、sfx、rts、devtools，各自有 README |
| `dist/` | `npm run build` 打包出的单文件游戏（不提交，GitHub Pages 发布时现场构建），可直接用浏览器打开 |

## 命令

```
npm install
npm run dev      # bastion3d 开发服务器（热更新），打开终端里显示的地址
npm run build    # 每个游戏输出 dist/<游戏>.html 单文件
npm run check    # Biome + TypeScript + knip + Vitest 并行；全部通过只输出一行
npm run fix      # Biome 自动修复和格式化,并把超 120 字的注释和 Markdown 折行
npm run test     # 只跑 Vitest（可加文件名）
npm run e2e      # Playwright 冒烟测试（先 build）
npm run bench    # 模拟性能基准（Node）
npm run codemap  # 生成 docs/CODEMAP.md（文件索引，不入库，首行用途注释汇总）
npm run new-game <名字>   # 从 games/_template 生成新游戏
npm run alloc -- bastion3d   # 每帧 JS 内存分配
npm run alloc:sim -- <模块.ts> <准备> <单步>   # 每个模拟步的内存分配（Node）
npm run loadtime -- dist/bastion3d.html   # 加载耗时（每次新开浏览器）
npm run gpu-perf   # 真 GPU（Vulkan）逐档位测 3000 僵尸围城帧耗时；PERF=1 的 @perf 测试用同一启动预设
npm run playtest -- --seeds 1-8          # 脚本玩家整局对战，各难度各波统计（平衡）
```

页面地址的 hash 开关（bastion3d）：`#perf` 性能面板，`#webgl` 用 WebGL 2 后端（没有 WebGPU 的环境），`#nodraw` 只跑逻辑不绘制，`#debug=path` 寻路调试层，
`#test`（浏览器内自测，含性能，需要 GPU）/ `#test-quick`。
