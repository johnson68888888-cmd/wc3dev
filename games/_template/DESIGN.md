# 拾光（新游戏模板）— 设计

最小但完整的示范游戏：`npm run new-game <名字>` 从这里复制出新游戏。玩法本身可以整个替换，结构照抄。

## 玩法
- 正方形场地（边长 24 米），点击 / 触摸地面让光球移动过去；碰到金币得 10 分，每 1.2 秒刷新一枚（最多 24 枚），45 秒一局。
- 数值全部在 `src/data/game.ts`；本文的数字由 `src/design.test.ts` 对照检查。

## 结构（新游戏照此组织）
- 模拟（不碰 DOM / three，可在 Worker 跑）：`world.ts` 状态，`systems.ts` 每步按顺序运行的系统，
  `commands.ts` 命令表（唯一改状态的入口），`events.ts` 事件种类，`sim.ts` 固定步长循环 + 状态哈希。
  `tsconfig.sim.json` 证明模拟不依赖 DOM / three。
- 表现：`view.ts`（WebGPURenderer + TSL 材质，按 `loop.alpha` 插值），`hud.tsx`（Preact + signals），
  `main.ts` 接线：输入 → 命令，事件 → 特效 / 界面。`save.ts` 存档 / 读档（纯数据），切到后台时自动存档，菜单「继续上一局」。
- 测试：`sim.test.ts` 每条规则一个测试 + 回放测试；`save.test.ts` 存档读档；`design.test.ts` 本文数字 = 数据表；
  `e2e/smoke.spec.ts` 浏览器冒烟、触屏、自动存档。
- 没有 WebGPU 时显示「需要最新版浏览器」。`#webgl` 是测试用开关（云端和 CI 没有 WebGPU）。
