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

## 4. 真机 GPU 遗留（PR #70，e40c22f，RX 9070 XT / Windows / WebGPU）

暂缓修复，下一轮按卡片做。截图命令见 PR #70；云端 CPU 预览看不出 G1、G2。

| 编号 | 问题 | 位置 |
|---|---|---|
| G1 | 骑士头盔：后斜方向背面仍过曝成白；钢甲噪点少了，但仍有成串黑白小点 | `games/bastion3d/src/hero-mat.ts` |
| G2 | 头部 / 胸部特写都裁掉角尖 | `games/bastion3d/e2e/shots.spec.ts` `CLOSE` |
| G3 | 举剑时持剑侧（右）肩刺朝后（不再朝下），肩甲穹顶与甲片间仍有小缝露背景 | `packages/figure/src/rig.ts` `PAD_FOLLOW` |
| G4 | 食尸鬼举爪正面看，手和小臂仍断开、露出空心袖口；`ghoul-aim-34` 拍到的是手臂下垂，测不到 | `games/bastion3d/src/ghoul-model.ts` |
| G5 | 骑士蓄力扭身时腰带骷髅和皮带被压扁，疑为本轮骨盆系数（`WAIST_BAND`）带出，未核实 | `packages/figure/src/crowd-pose.ts` |
| G6 | budget 测试只在 `BUDGET_LOG=1` 时打印管线数；不带 `PERF` 的那次走软件 WebGL，不是显卡 | `games/bastion3d/e2e` budget |
| G7 | 触屏造墙 e2e 失败，main 上同样失败 | `games/bastion3d/e2e` touch |

已通过：肩甲顶部不再过曝；铁卫大腿留在裙甲内（4 个攻击时刻 × 3 个角度）；管线 WebGPU 77、WebGL 76；
PR 的截图命令直接拿到 WebGPU。
