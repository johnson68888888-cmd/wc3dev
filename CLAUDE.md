# 开发规则

本仓库**完全由 AI 开发，没有人工编程**。规则的目标：基础扎实、复用性高、性能架构好，并且让 AI 每次会话
**读得少、改得准、验证快、省 token**。与现有代码冲突时以本文件为准，改代码去符合它。

本文件每次会话都会加载，只放必须常驻的规则；细则按需读：
- 做模拟 / 状态 / 命令 / 存档 / Worker 相关工作前读 `docs/rules/architecture.md`
- 做渲染 / 热路径 / 性能相关工作前读 `docs/rules/performance.md`
- 分支 / PR / CI 流程见 `CONTRIBUTING.md`；各系统入口和已知问题见 `docs/HANDOFF.md`；审计规则和待办见 `docs/AUDIT.md`
- 需要当前进度、预算数字、已知问题时读 `docs/STATUS.md`；卡片流程（AI）不逐卡更新它（高频冲突文件），只在改动让它写的内容变了时才改

## 1. 原则

1. **不考虑兼容。** 只面向最新版 Chrome / Edge / Safari / Firefox（桌面和移动端），不写 polyfill、降级分支、特性检测回退。
   缺少必需特性（如 WebGPU）直接显示「需要最新版浏览器」。
2. **最新特性、最新依赖。** 开工先 `npm outdated`，全部升到最新（含大版本），修完破坏性变更、测试通过再做新功能。
   大版本升级学到的 API 变化写进 `docs/notes/<库>.md`，以后的会话直接读笔记，不重复查资料。
3. **复用优先。** 通用能力放 `packages/`，游戏只写规则、数据、内容。同样的代码出现第二次就抽取。
4. **框架能省事就引入。** 优先选 AI 熟悉的主流库（少查文档）；同类需求只用一个库；引入后登记到第 2 节。
5. **性能是功能。** 每个游戏有性能预算，超预算按 bug 处理（见 `docs/rules/performance.md`）。
6. **测试是唯一的安全网。** 没有人工审查，所以每条规则都要有自动测试，`npm run check` 不过不提交。

## 2. 技术栈（一律用最新版，版本号只作记录）

| 用途 | 选型 |
|---|---|
| 构建 | Vite 8 + vite-plugin-singlefile（单文件 HTML，依赖全部内联；Worker 用 `?worker&inline`） |
| 语言 | TypeScript 7 `strict`；数据表 `as const satisfies` |
| 3D | three 0.187 **WebGPURenderer + TSL**（不用 WebGLRenderer，不写 GLSL） |
| UI | Preact 11 + @preact/signals（不用 innerHTML） |
| 测试 | Vitest 5（逻辑 + `bench`，Node 里跑）；Playwright（冒烟、交互、截图、性能） |
| 检查 / 格式化 | Biome 2；knip（死代码 / 未用依赖，`npm run check` 里跑） |
| 包管理 / CI | npm workspaces（提交 lockfile）；GitHub Actions：PR 只跑 check + bench + build（快），Playwright e2e 在 main 合并后 / 每天 / 手动跑，失败自动开 issue；main 自动构建 `dist/` 并发布到 GitHub Pages（`dist/` 不提交） |

按需引入并登记：ECS（如 bitecs）、物理、寻路、音频等。

## 3. 目录

```
packages/  core（无 three / DOM：数学、种子随机、循环、命令 / 事件、SoA / packed 存储、空间哈希、存档）
           render  procgeo  kit  figure  brute（尸王模型）  sfx（合成音效）  input  rts（sim / view 两个入口）  devtools
           （`ui`：第二个游戏要共享 HUD 组件时再建）
games/     bastion3d  boss  _template（新游戏模板）
docs/      STATUS.md  rules/  notes/  CODEMAP.md
```

- 依赖方向：`games → packages`，包之间单向，`core` 在最底层。每个包只从 `src/index.ts` 导出，禁止深路径导入。
- 通用包里不出现游戏判断（`key === 'tower'` 只能写在 `games/`），通过参数、数据表、回调扩展。

## 4. 面向 AI 的写法（省 token）

**让 AI 少读：**
- 每个文件第一行一句话说明用途；每个包的 `README.md` ≤ 40 行，只写导出 API 的签名和一个例子。
  AI 用包时读 README 和类型，不读实现。
- `docs/CODEMAP.md` 每个文件一行（路径 + 用途），新增 / 删除 / 改名文件时同步更新。AI 先查它再打开文件，不做大范围搜索。
- 文件 ≤ 300 行、函数 ≤ 50 行（Biome 强制，测试和 e2e 也算）；按功能拆文件，文件名就是功能名（`repair.ts`、`flow-field.ts`），一看就知道去哪改。
- 类型就是文档：公开函数写完整的参数和返回类型，名字自解释，注释只写「为什么」，不写「做了什么」。
- 构建产物、lockfile、大文件放进 `.ignore`，不出现在搜索结果里。

**让 AI 改得准：**
- 数值全部放 `data/*.ts` 表，调平衡只改一行数据；界面颜色放 CSS 调色板变量（`:root`），同一游戏里重复的颜色测试检查。
- 一行只做一件事，由 Biome 格式化（行宽 120），避免超长行——编辑时要匹配整段文字，长行浪费 token、容易改错。
- 同一概念全仓库只用一个名字，一个名字只指一个概念（同一游戏内、packages 内导出名不重复，测试检查）；
  不留注释掉的代码、废弃函数和旧接口（改 API 时同一次提交改完所有调用方）。
- 禁止 `any`；实体 id 用 branded type。类型错误在编译期暴露，比运行后排查省得多。

**让 AI 验证快：**
- `npm run check` 只输出失败项（文件:行 + 期望 / 实际），全部通过时只输出一行汇总。
- 能单独跑：`npx vitest run <文件>`、`npx playwright test -g <名字>`；改哪里先跑哪里，提交前再跑全部。
- 先用状态断言验证（读游戏状态 JSON），截图只在改画面时用，用小尺寸。
- 新游戏用 `npm run new-game <名字>` 从 `games/_template` 生成，不从零写。

**其他编码规则：**
- ES module 显式 import / export；不共享全局作用域，不靠文件名排序，不用 `window.xxx` 传值（调试句柄除外）。
- 模拟和渲染分离；玩家、AI、UI、测试只通过「命令」改状态；特效和音效由表现层消费「事件」产生（细则见 architecture.md）。
- 输入只用 Pointer Events，经 `packages/input` 动作映射；同一操作的键盘、鼠标、触屏写法在一处定义。
- 着色器只用 TSL。热路径（每帧 / 每步）不分配内存（细则见 performance.md）。
- 优先用的平台特性：WebGPU / TSL compute、Worker + OffscreenCanvas、`<dialog>`、popover、View Transitions、
  CSS 嵌套、容器查询、`:has()`、ES2025+（迭代器辅助、Set 方法、`Promise.withResolvers`、`Object.groupBy`、顶层 await）。
- 语言：界面文字和 `DESIGN.md` 用中文；代码、注释、README、notes、提交信息用英文（省 token）。

## 5. 测试与交付

- 每条玩法规则一个 Vitest 测试，放在代码旁边（`*.test.ts`），通过命令驱动模拟、断言状态，不碰渲染；
  期望值从数据表读，不写死数字（调平衡不用改测试）。
- 回放测试（同种子 + 同命令 → 同状态哈希）、存档读档测试、重开无泄漏测试。
- Playwright：冒烟（加载、开局、无控制台报错）、指针和触屏交互、关键截图；性能测试打 `@perf` 标签，只在有 GPU 的机器上跑。
- 云端环境没有 GPU：只跑逻辑测试和冒烟测试。
- 每个游戏 `npm run build` 输出 `dist/<游戏>.html` 单文件，可直接打开或发布成 Claude Artifact。
- 一次提交只做一件事，提交信息写清改了什么、为什么（以后的会话靠 `git log` 了解历史）。

## 6. 文档

- 文档和代码同一次提交更新：改了 API、规则、流程、数字，就同时改 README / `docs/rules` / `docs/notes` / `STATUS.md` /
  `CODEMAP.md`，以及本文件。
- 只写现状，不写历史（历史在 `git log`）；过时、重复、已完成的内容直接删，常驻文件越短越好。
- 规则写成可检查的形式，能自动检查的放进 `npm run check`（如 `scripts/docs.test.ts`、`scripts/rules.test.ts`；
  各游戏 `design.test.ts` 核对 `DESIGN.md` 里的数字和数据表一致）。
