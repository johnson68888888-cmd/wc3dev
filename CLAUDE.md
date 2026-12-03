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
6. **性能是功能。** 每个游戏有明确的性能预算（第 6 节），超预算按 bug 处理；先测量再优化，优化提交附前后数据。

## 2. 技术栈

版本号是 2026-12 写入时的最新版，只作记录；实际一律用最新版。

| 用途 | 选型 | 说明 |
|---|---|---|
| 构建 / 开发服务器 | Vite 8 + vite-plugin-singlefile | `npm run dev` 热更新；`npm run build` 输出单文件 HTML，所有依赖内联（不走 CDN）；Worker 用 `?worker&inline` |
| 语言 | TypeScript 7，`strict` | 数据表用 `as const satisfies` 约束类型 |
| 3D | three 0.187，**WebGPURenderer + TSL** | 新代码不用 WebGLRenderer、不写 GLSL；计算密集的逻辑（大规模群体、粒子）用 TSL compute |
| UI（HUD、菜单、面板） | Preact 11 + @preact/signals | 不再拼 innerHTML 字符串、不再手写脏检查 |
| 逻辑测试 / 基准 | Vitest 5（含 `vitest bench`） | 在 Node 里跑，不需要 GPU |
| 端到端测试 / 截图 | Playwright | 冒烟、交互（指针 / 触屏）、截图、性能 |
| 代码检查 / 格式化 | Biome 2 | 取代 ESLint + Prettier |
| 包管理 | npm workspaces | 提交 `package-lock.json` |
| CI / 依赖更新 | GitHub Actions + Renovate | 见第 8 节 |

按需引入（需要时再加，加了就登记）：ECS（如 bitecs）、物理、寻路、音频等。

## 3. 目录结构（目标）

```
package.json            workspaces、统一脚本
packages/
  core/       数学、带种子随机数、噪声、固定步长循环、命令 / 事件队列、SoA 实体存储、对象池、
              空间哈希、存档序列化（不依赖 three 和 DOM）
  render/     WebGPU 渲染器初始化、后期、TSL 材质库、程序化烘焙贴图、自适应画质
  procgeo/    程序化几何（原 lib/procgeo.js）
  kit/        建筑与道具零件（原 lib/kit.js）
  figure/     人形群体模型（原 lib/figure.js）
  input/      Pointer Events 手势识别 + 动作映射（键盘 / 鼠标 / 触屏 / 手柄 → 动作）
  rts/        RTS 通用：网格、流场、A*、建造 / 升级 / 修理框架（sim 入口）；相机、框选、放置预览（view 入口）
  ui/         Preact 组件：资源条、建造栏、选中面板、小地图、消息、提示
  devtools/   测试面板、截图（原 lib/snap.js）、性能 HUD、调试面板
games/
  bastion3d/  游戏规则、数据表、内容、DESIGN.md
  boss/
docs/adr/     架构决策记录
```

- `packages/*` 不依赖 `games/*`；游戏之间不互相依赖；`core` 不依赖 three 和 DOM（这样能在 Node 和 Worker 里跑）。
- 每个包有 `src/index.ts` 作为唯一出口和一份简短 README（API + 例子）。既有模拟又有表现的包分成两个入口：
  `pkg/sim`（不依赖 three / DOM）和 `pkg/view`。

## 4. 编码规则

- **模块：** ES module，显式 import / export。禁止共享全局作用域、禁止靠文件名排序决定加载顺序、禁止 `window.xxx` 传值（调试句柄除外）。
  只从包的公开入口导入，禁止深路径导入（`@wc3dev/kit/src/xxx`）。
- **模拟和渲染分离：** 游戏状态是纯数据（对象、TypedArray），不含 three 对象；渲染层只读状态。详见第 5 节。
- **数据驱动：** 建筑、单位、敌人、升级、波次等数值放在 `data/*.ts` 表里，逻辑代码里不写死数字。
- **通用包不写游戏判断：** `if (key === 'tower')` 这类代码只能出现在 `games/` 里；通用包通过参数、数据表和回调扩展。
- **输入：** 只用 Pointer Events（不用 mouse / touch 事件），通过 `packages/input` 的动作映射接入；
  同一个操作的键盘、鼠标、触屏写法在一处定义。
- **UI：** Preact 组件 + signals；文字通过组件渲染，不用 innerHTML。
- **着色器：** 只用 TSL。
- **类型：** 禁止 `any`（用 `unknown` 再收窄）；实体 id 用 branded type（`type ZombieId = number & { __z: true }`）；
  公开 API 写 TSDoc。改公开 API 时同一次提交改完所有调用方，不保留旧接口。
- **优先使用的平台特性：** WebGPU / TSL compute、Pointer Events、Web Worker + OffscreenCanvas、
  `<dialog>`、popover、View Transitions、CSS 嵌套、容器查询、`:has()`、`light-dark()`、
  ES2025+（迭代器辅助方法、Set 方法、`Promise.withResolvers`、`Object.groupBy`、顶层 await、`structuredClone` 等）。
  这些用在非热路径；热路径的写法见第 6 节。
- **断言：** 开发期用 `core` 的 `assert()` 尽早报错，只在 `import.meta.env.DEV` 生效，生产构建自动剔除。
- **命名：** 文件 kebab-case；类型 PascalCase；函数和变量 camelCase；数据表常量 UPPER_SNAKE。
- **语言：** 界面文字、设计文档用中文；代码、注释、提交信息用英文。
- **体量：** 单个文件超过约 400 行就拆；函数只做一件事。

## 5. 架构

### 5.1 分层（依赖只能向下）

```
games/*                    组合：数据表 + 系统列表 + 视图 + UI
ui / devtools / input      读状态、发命令
render / view 入口          读状态、消费事件，做表现
sim 入口（rts/sim 等）       通用模拟系统
core                       无 three、无 DOM
```

- sim 代码用单独的 tsconfig（`lib` 不含 DOM、不引 three 类型），在编译期保证它能跑在 Node 和 Worker 里。

### 5.2 单向数据流：输入 → 命令 → 模拟 → 状态 / 事件 → 表现

- **命令（Command）：** 玩家、AI、UI、测试、回放改游戏状态的唯一途径。命令是可序列化的纯数据（`{ t: 'build', key, x, z }`），
  每种命令在一处定义「校验」和「执行」。UI 不直接改状态。这样存档、回放、撤销、AI、联机、测试共用同一条路。
- **系统（System）：** 模拟由按固定顺序执行的系统组成，签名 `(world, dt) => void`，每个系统只读写自己负责的数据。
  游戏 = 数据表 + 系统列表；加玩法就加系统，不改别的系统。
- **事件：** 模拟里发生的事（受伤、死亡、建成、开火）写进本步的事件队列；特效、音效、UI 提示由表现层消费事件产生。
  **模拟代码里不调用特效、音效和 UI。**
- **实体：** 数量大的同类实体（僵尸、弹体、粒子）用 SoA TypedArray + 空闲列表；数量少的复杂实体（建筑、英雄）用普通对象。
  实体之间用整数 id 引用，不持有对方的对象引用（删除和存档都安全）。选用 bitecs 等 ECS 后全项目统一用它。

### 5.3 确定性

- 模拟固定步长（默认 20 Hz），时间只来自步数。模拟里禁止 `Math.random`、`Date.now`、`performance.now`。
- 随机数用 `core` 的带种子 RNG，每个子系统一条独立的流，加新的随机调用不改变其他系统的结果。
- 同种子 + 同命令序列 → 同一个状态哈希。这是回放、存档和 bug 复现的基础，有测试保证（第 7 节）。
- 渲染按显示器刷新率运行，在两个模拟步之间插值位置和朝向。

### 5.4 Worker

- 计算量大的模拟放进 Worker；主线程只做输入、渲染和 UI。
- 状态用 `postMessage` + Transferable 双缓冲传快照，不依赖 `SharedArrayBuffer`（单文件 / Artifact 托管设置不了 COOP/COEP 头）。

### 5.5 资源生命周期

- three 对象（几何、材质、贴图、RenderTarget）谁创建谁释放。视图层按实体 id 维护映射，实体消失时回收到池里。
- 重开一局、切关不留泄漏：测试检查 `renderer.info` 的几何和贴图数量回到基线。

## 6. 性能

### 6.1 预算

| 项目 | 桌面（集显） | 中端手机 |
|---|---|---|
| 帧率 | 60 fps | 30 fps |
| 主线程 JS / 帧 | ≤ 6 ms | ≤ 12 ms |
| 模拟 / 步（20 Hz） | ≤ 4 ms | ≤ 8 ms |
| 绘制调用 | ≤ 300 | ≤ 150 |
| 每帧 JS 内存分配 | ≈ 0（性能面板里看不到周期性 GC） | 同左 |
| 打开到可玩 | ≤ 3 s | ≤ 5 s |

- 每个游戏在 `DESIGN.md` 写明规模目标（例：bastion3d 3000 只僵尸攻城时满足上表），并有对应的性能测试。

### 6.2 热路径（每帧 / 每步执行的代码）

- 不分配：不创建对象、数组、闭包、字符串；不用 `map / filter / forEach`、展开、解构返回值；用普通 `for` 循环和预分配缓冲。
  临时向量用模块级 scratch，频繁创建销毁的对象用 `core` 的对象池。
- 不做 O(n²)：范围查询用 `core` 的空间哈希 / 网格；大量单位寻路共享流场，不给每个单位跑 A*。
- 不重复计算：状态变化驱动更新（脏标记 / 事件），不每帧重建不变的东西；重计算分帧做或放进 Worker。

### 6.3 渲染

- 同类物体用 InstancedMesh / BatchedMesh；静态场景合并几何；材质从材质库共享，不按实例克隆。
- 大规模动画和粒子放到 GPU（TSL compute + storage buffer），CPU 只上传变化的数据。
- 视锥剔除 + LOD；远处单位降低动画更新频率。
- 自适应画质：按实际帧时间自动调整渲染分辨率、阴影、后期档位（这是性能调节，不是兼容降级）。
- 开局前用 `renderer.compileAsync` 预编译管线，避免物体第一次出现时卡顿。

### 6.4 度量

- `devtools` 性能 HUD（`?perf`）：帧时间分项（模拟 / 渲染 / UI）、绘制调用、三角形、实体数、JS 堆。
- 模拟热点用 `vitest bench` 做基准；画面性能用 Playwright 性能测试（`@perf` 标签）。性能比上次回退超过 10% 按 bug 处理。

## 7. 测试

- 每条玩法规则都要有 Vitest 单元测试，和代码放在一起（`*.test.ts`），在 Node 里直接跑。
  测试通过命令驱动模拟、断言状态，不碰渲染。
- 回放测试：固定种子 + 录好的命令序列跑 N 步，状态哈希必须和记录一致；存档 → 读档 → 继续跑，结果和不存档一致。
- 内存测试：开局 → 重开若干次后，`renderer.info` 和实体池回到基线。
- Playwright：冒烟（加载、开局、控制台无报错）、指针和触屏交互、关键画面截图。
  性能测试单独打标签，只在有 GPU 的机器上跑。
- 提交前必须通过 `npm run check`（Biome + tsc + Vitest）。
- 云端开发环境没有 GPU：跑逻辑测试和冒烟测试，性能测试留给本地。

## 8. 工程

- **CI：** GitHub Actions 每次 push 跑 `npm run check`、`npm run build` 和 Playwright 冒烟；不通过不合并。
- **依赖自动更新：** Renovate 每周对所有依赖（包括大版本）提 PR，CI 通过就合并，配合原则 3。
- **架构决策记录：** 重要的架构选择、引入新框架都写一份 `docs/adr/NNN-标题.md`（背景、决定、后果），中文。
- **调试入口：** URL 参数统一由 `devtools` 解析：`?seed=` 固定种子、`?debug` 调试面板、`?perf` 性能 HUD、`?test` 浏览器内测试。
- **新游戏起步：** `npm run new-game <名字>` 从模板生成 `games/<名字>`（入口、数据表、系统列表、DESIGN.md、测试骨架）。
  模板本身就是通用包用法的示例，通用包改 API 时同步更新模板。

## 9. 交付

- 每个游戏 `npm run build` 输出 `dist/<游戏>.html` 单文件，可以直接用浏览器打开，也可以直接发布成 Claude Artifact。
- 每个游戏维护 `DESIGN.md`（玩法、数值、操作、性能目标、技术要点），改玩法时同步更新。
- 一次提交只做一件事；先跑测试再提交。

## 10. 迁移计划（现有代码）

现有 `lib/`、`bastion3d/src/` 是旧的「拼接进同一作用域」写法。迁移期间新功能直接写在新结构里，旧代码按下列顺序改造，
每一步都保持游戏可玩、测试通过：

1. 搭 Vite + TypeScript + npm workspaces + Biome 骨架和 CI；`lib/*` 迁成 `packages/*`，`bastion3d` 改成显式 import
   （可以先 `allowJs`，再逐个转 TS）。
2. 升级到最新版 three；`packages/input` 用 Pointer Events 统一鼠标和触屏，替换 `11_input.js` 和 `11b_touch.js`。
3. 模拟和渲染分离：`core` 的命令 / 事件 / 系统 / SoA 存储落地，特效和音效改成消费事件；数值表抽成 `data/*.ts`；
   逻辑测试迁到 Vitest，加回放测试和存档 / 读档。
4. 渲染迁到 WebGPURenderer + TSL：群体动画、地面混合、贴图烘焙改写成 TSL，僵尸群体用 compute；加自适应画质和性能 HUD。
5. HUD 和菜单改成 Preact 组件。
6. `boss/` 改用共享包，删除重复的程序化几何和 boss 模型代码；补新游戏模板。
