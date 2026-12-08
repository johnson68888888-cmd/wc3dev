# 代码质量与性能审计（规则 + 自查清单）

主导开发的同学拉代码时读一遍「给功能开发的自查清单」即可；第 1 节说明审计怎么进 main，第 3 节是怎么测。

## 1. 审计流程

- 云端审计（Claude 会话）只读：读 main 上的新代码，不推 main、不开 PR、不改代码。
- 审计规则、发现台账和报告都在 GitHub 分支 `claude/audit-cloud`（`RULES.md`、`REPORT-STANDARD.md`、`ledger.md`、
  `reports/`）；待办发现看那里的 `ledger.md`（编号 `A<n>`）。
- 发现只以卡片进 main：Mac 调度把新的 `A<n>` 建成卡，走卡片流水线（`CONTRIBUTING.md` §2），卡号回写在该分支。
- 性能结论带数字；云端没有 GPU，帧时间和每帧分配只是上限，不据此改渲染代码（见 `docs/rules/performance.md` Measuring）。

## 2. 给功能开发的自查清单（提 PR 前）

1. 每步 / 每帧跑的代码（`simStep` 下的各 `*Step` / `*Update`，`renderFrame` 下的各 `*View` / `*Render`）里：
   不用 `for…of`、`map` / `filter` / `some` / `find` / `reduce` / 展开 / 解构返回值，不建对象和数组，不调
   `Math.hypot`（比较距离用平方）。这些在 bench 里都量得出来。
2. 只在点击、命令、施法、升级时跑的代码随便写（`heroDef`、`amp`、商店检查等），注释里写明「per cast, may allocate」。
3. 新的单位 / 英雄 / 装备机制如果每步都跑，确认 `npm run bench` 的两个分配测试仍在 12 KB 以内（见第 3 节）。
4. 新的可见物体优先进已有的实例池（`ModelInstances`、`FxInstances`、`InstanceCells`）；每个独立 `Mesh` 至少一个
   draw call，有阴影再加一个。手机预算 150。
5. 事件载荷（`events.ts`）直接带表现层要用的实体 / 格号，别让表现层去「猜」是哪个（拾取提示曾因此显示错物品）。
6. 表现层（`present` / `place` / `minimap` / `picking` / `float-text`）：「显示什么、放哪、选谁」的判断写成不依赖 DOM / three /
   camera 的纯函数放进 `*-logic.ts` 并加 Vitest，绘制文件只调用它们。

## 3. 怎么测

| 要看什么 | 命令 | 说明 |
|---|---|---|
| 每步耗时 / 分配 | `npm run bench` | 场景在 `games/bastion3d/src/siege-fixture.ts`：`siege`（塔防 3000 僵尸）和 `army`（同一场围城 + 30 名士兵 + 带 3 件传奇的英雄），分配预算 12 KB / 步 |
| 每步分配来源 | `npm run alloc:sim -- games/bastion3d/src/siege-fixture.ts army siegeStep` | 按函数列出 B/step |
| 每帧分配来源 | `PW_CHROMIUM=/opt/pw-browsers/chromium npm run alloc -- bastion3d --setup '<js>'` | 软件渲染约 3 帧 / 10 秒，结果是上限 |
| draw call / 三角形 | `BUDGET_LOG=1 PW_CHROMIUM=... npx playwright test -g budgets --trace off` | 先 `npm run build` |
| 测试覆盖 | 临时装 `@vitest/coverage-v8`（同 vitest 版本，不提交）后 `npx vitest run --coverage.enabled` | |
