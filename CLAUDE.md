# 开发规则

本仓库所有开发（人和 AI）都遵守这份规则。与旧代码冲突时以本文件为准，旧代码按「迁移计划」逐步改造。

## 1. 原则

1. **不考虑兼容。** 只面向最新版 Chrome / Edge / Safari / Firefox（桌面和移动端）。不写 polyfill、降级分支、特性检测回退。
   缺少必需特性（例如 WebGPU）时直接显示「需要最新版浏览器」，不做替代实现。
2. **全部用最新特性。** 平台有新 API 就用新 API，不用旧写法（见第 4 节清单）。
3. **依赖全部用最新版本。** 新增依赖装最新版；每次开工先 `npm outdated`，全部升级到最新（包括大版本），
   修完破坏性变更、测试通过后再开始新功能。不为旧版本写兼容代码，不锁旧版本。
4. **代码基础和复用优先。** 通用能力先做进 `packages/`，游戏只写游戏本身的规则、数据和内容。
   同样的代码出现第二次就必须抽取；写新模块时先想「下一个游戏能不能直接用」。
5. **为快速开发服务。** 能省开发时间的框架和库直接引入，标准是：省下的工作量明显大于学习和打包成本，
   项目活跃、支持 ES module 和 tree-shaking。引入后登记到第 2 节的表里，同类需求统一用同一个库，不重复引入。

## 2. 技术栈

版本号是 2026-12 写入时的最新版，只作记录；实际一律用最新版。

| 用途 | 选型 | 说明 |
|---|---|---|
| 构建 / 开发服务器 | Vite 8 + vite-plugin-singlefile | `npm run dev` 热更新；`npm run build` 输出单文件 HTML，所有依赖内联（不走 CDN） |
| 语言 | TypeScript 7，`strict` | 数据表用 `satisfies` 约束类型 |
| 3D | three 0.187，**WebGPURenderer + TSL** | 新代码不用 WebGLRenderer、不写 GLSL；计算密集的逻辑（大规模群体、粒子）用 TSL compute |
| UI（HUD、菜单、面板） | Preact 11 + @preact/signals | 不再拼 innerHTML 字符串、不再手写脏检查 |
| 逻辑测试 | Vitest 5 | 在 Node 里跑，不需要 GPU |
| 端到端测试 / 截图 | Playwright | 冒烟、交互（指针 / 触屏）、截图、性能 |
| 代码检查 / 格式化 | Biome 2 | 取代 ESLint + Prettier |
| 包管理 | npm workspaces | 提交 `package-lock.json` |

按需引入（需要时再加，加了就登记）：ECS（如 bitecs）、物理、寻路、音频等。

## 3. 目录结构（目标）

```
package.json            workspaces、统一脚本
packages/
  core/       数学、随机数、噪声、事件、固定步长循环、存档序列化（不依赖 three）
  render/     WebGPU 渲染器初始化、后期、TSL 材质库、程序化烘焙贴图
  procgeo/    程序化几何（原 lib/procgeo.js）
  kit/        建筑与道具零件（原 lib/kit.js）
  figure/     人形群体模型（原 lib/figure.js）
  input/      Pointer Events 手势识别 + 动作映射（键盘 / 鼠标 / 触屏 / 手柄 → 动作）
  rts/        RTS 通用：相机、框选、网格、放置预览（原 lib/ghost.js）、流场、A*、升级 / 修理框架
  ui/         Preact 组件：资源条、建造栏、选中面板、小地图、消息、提示
  devtools/   测试面板、截图（原 lib/snap.js）、性能 HUD
games/
  bastion3d/  游戏规则、数据表、内容、DESIGN.md
  boss/
```

- `packages/*` 不依赖 `games/*`；游戏之间不互相依赖；`core` 不依赖 three 和 DOM（这样能在 Node 和 Worker 里跑）。
- 每个包有 `src/index.ts` 作为唯一出口和一份简短 README（API + 例子）。

## 4. 编码规则

- **模块：** ES module，显式 import / export。禁止共享全局作用域、禁止靠文件名排序决定加载顺序、禁止 `window.xxx` 传值（调试句柄除外）。
- **模拟和渲染分离：** 游戏状态是纯数据（对象、TypedArray），不含 three 对象；渲染层只读状态。
  模拟固定步长、随机数带种子、结果确定，状态可以直接序列化成存档。计算量大的模拟放进 Worker。
- **数据驱动：** 建筑、单位、敌人、升级、波次等数值放在 `data/*.ts` 表里，逻辑代码里不写死数字。
- **输入：** 只用 Pointer Events（不用 mouse / touch 事件），通过 `packages/input` 的动作映射接入；
  同一个操作的键盘、鼠标、触屏写法在一处定义。
- **UI：** Preact 组件 + signals；文字通过组件渲染，不用 innerHTML。
- **着色器：** 只用 TSL。
- **优先使用的平台特性：** WebGPU / TSL compute、Pointer Events、Web Worker + OffscreenCanvas、
  `<dialog>`、popover、View Transitions、CSS 嵌套、容器查询、`:has()`、`light-dark()`、
  ES2025+（迭代器辅助方法、Set 方法、`Promise.withResolvers`、`Object.groupBy`、顶层 await、`structuredClone` 等）。
- **语言：** 界面文字、设计文档用中文；代码、注释、提交信息用英文。
- **体量：** 单个文件超过约 400 行就拆；函数只做一件事。

## 5. 测试

- 每条玩法规则都要有 Vitest 单元测试，和代码放在一起（`*.test.ts`），在 Node 里直接跑。
- Playwright：冒烟（加载、开局、控制台无报错）、指针和触屏交互、关键画面截图。
  性能测试单独打标签，只在有 GPU 的机器上跑。
- 提交前必须通过 `npm run check`（Biome + tsc + Vitest）。
- 云端开发环境没有 GPU：跑逻辑测试和冒烟测试，性能测试留给本地。

## 6. 交付

- 每个游戏 `npm run build` 输出 `dist/<游戏>.html` 单文件，可以直接用浏览器打开，也可以直接发布成 Claude Artifact。
- 每个游戏维护 `DESIGN.md`（玩法、数值、操作、技术要点），改玩法时同步更新。
- 一次提交只做一件事；先跑测试再提交。

## 7. 迁移计划（现有代码）

现有 `lib/`、`bastion3d/src/` 是旧的「拼接进同一作用域」写法。迁移期间新功能直接写在新结构里，旧代码按下列顺序改造，
每一步都保持游戏可玩、测试通过：

1. 搭 Vite + TypeScript + npm workspaces 骨架；`lib/*` 迁成 `packages/*`，`bastion3d` 改成显式 import（可以先 `allowJs`，再逐个转 TS）。
2. 升级到最新版 three；`packages/input` 用 Pointer Events 统一鼠标和触屏，替换 `11_input.js` 和 `11b_touch.js`。
3. 模拟和渲染分离，数值表抽成 `data/*.ts`，逻辑测试迁到 Vitest；加存档 / 读档。
4. 渲染迁到 WebGPURenderer + TSL：群体动画、地面混合、贴图烘焙改写成 TSL，僵尸群体用 compute。
5. HUD 和菜单改成 Preact 组件。
6. `boss/` 改用共享包，删除重复的程序化几何和 boss 模型代码。
