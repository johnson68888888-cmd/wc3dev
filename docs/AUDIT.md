# 代码质量与性能审计（交接 + 规则）

审计方（Claude 会话）读 main 上的新代码，以小 PR 提交修复。本文写审计的规则、怎么测、已做的和待办的发现。
主导开发的同学拉代码时读一遍「给功能开发的自查清单」即可；其余是审计会话的工作记录。

## 1. 审计规则

- **只修不加**：只做性能、内存 / 资源释放、规则违例、死代码、测试缺口、明显 bug；不加功能，不改玩法方向和数值。
  需要改设计或数值才能修的，记进第 4 节，由主导开发决定。
- **一个 PR 一件事**，分支名 `claude/audit-<主题>`，标题 `<范围>: <改了什么>`（英文），描述写改前 / 改后的数字和验证方式。
- **CI 绿就 squash 合并**，不等人工批准；合并前确认能干净合进最新 main（有冲突时由审计方 rebase，功能分支优先）。
  只改热点文件里的几行，避免和进行中的功能分支大面积冲突。
- 行为不变的重构：模拟代码改动要过回放 / 存档 / 随机命令不变量测试（都在 `npm run check` 里）；
  大改按 `docs/STATUS.md` Known issues 里的「stateHash 每 100 步对比」做法。
- 性能结论带数字：分配用 `npm run alloc:sim` 至少跑两次（V8 内联有随机性），draw call 用 e2e 的 `BUDGET_LOG=1`。
  云端没有 GPU，帧时间和每帧分配只是上限，不据此改渲染代码（见 `docs/rules/performance.md` Measuring）。
- 审计方的 API 权限删不了远端分支：合并后的 `claude/audit-*` 分支请在 GitHub 上顺手删掉。

## 2. 给功能开发的自查清单（提 PR 前）

1. 每步 / 每帧跑的代码（`simStep` 下的各 `*Step` / `*Update`，`renderFrame` 下的各 `*View` / `*Render`）里：
   不用 `for…of`、`map` / `filter` / `some` / `find` / `reduce` / 展开 / 解构返回值，不建对象和数组，不调
   `Math.hypot`（比较距离用平方）。这些在 bench 里都量得出来。
2. 只在点击、命令、施法、升级时跑的代码随便写（`heroDef`、`amp`、商店检查等），注释里写明「per cast, may allocate」。
3. 新的单位 / 英雄 / 装备机制如果每步都跑，确认 `npm run bench` 的两个分配测试仍在 12 KB 以内（见第 3 节）。
4. 新的可见物体优先进已有的实例池（`ModelInstances`、`FxInstances`、`InstanceCells`）；每个独立 `Mesh` 至少一个
   draw call，有阴影再加一个。手机预算 150。
5. 事件载荷（`events.ts`）直接带表现层要用的实体 / 格号，别让表现层去「猜」是哪个（拾取提示曾因此显示错物品）。

## 3. 怎么测

| 要看什么 | 命令 | 说明 |
|---|---|---|
| 每步耗时 / 分配 | `npm run bench` | 场景在 `games/bastion3d/src/siege-fixture.ts`：`siege`（塔防 3000 僵尸）和 `army`（同一场围城 + 30 名士兵 + 带 3 件传奇的英雄），分配预算 12 KB / 步 |
| 每步分配来源 | `npm run alloc:sim -- games/bastion3d/src/siege-fixture.ts army siegeStep` | 按函数列出 B/step |
| 每帧分配来源 | `PW_CHROMIUM=/opt/pw-browsers/chromium npm run alloc -- bastion3d --setup '<js>'` | 软件渲染约 3 帧 / 10 秒，结果是上限 |
| draw call / 三角形 | `BUDGET_LOG=1 PW_CHROMIUM=... npx playwright test -g budgets --trace off` | 先 `npm run build` |
| 测试覆盖 | 临时装 `@vitest/coverage-v8`（同 vitest 版本，不提交）后 `npx vitest run --coverage.enabled` | 见第 4 节结论 |

## 4. 待办发现

只写还没修的；已修的看 `git log --grep audit` 或分支名 `claude/audit-*` 的 PR。

需要设计决定或真机，未修：

- **工地的 draw call 偏高**。每个工地是建筑模型的两份完整拷贝（实体 + 绿色外壳，各按材质拆成多个 Mesh）再加一个
  边框，不走实例化。实测（640 × 400，WebGL 2，完整画质）：开局 87 → 放 10 个房屋工地 142 → 再放 10 个塔工地 174。
  拖动成排建造最多 20 个（`PLACE_VIEW.rowMax`），最低画质档也会超手机预算 150。
  方案：工地改用 `ModelInstances` + 逐实例「切割高度」属性，在片元着色器里按高度丢弃 / 换外壳色（一种模型一个
  draw call，新增 2 条管线，需要 warmUp 和 e2e 管线计数一起改）。改动大、要真 GPU 验证，留给后续批次。
- **表现层没有单元测试**：`present.ts`、`place.ts`、`minimap.ts`、`picking.ts`、`float-text.ts` 等行覆盖率 0
  （依赖 DOM / three，只由 e2e 覆盖）。模拟代码覆盖率高。表现层的 bug（如 PR 62）只能靠 e2e 或读代码发现；
  新的表现层逻辑尽量写成不依赖 DOM 的纯函数放进可测文件。
- 云端每帧分配采样（400 僵尸 + 30 士兵 + 40 建筑，软件渲染）约 390 KB / 帧，大头在 three 的 uniform 绑定和
  属性更新（随 draw call 数增长），其次是 `zDraw`、`uDraw` 的 double 装箱（Maglev，真机 TurboFan 后会少）。
  需要真 GPU 上复测再决定是否处理。
