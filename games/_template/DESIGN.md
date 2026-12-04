# 拾光（新游戏模板）— 设计

最小但完整的示范游戏：`npm run new-game <名字>` 从这里复制出新游戏。玩法本身可以整个替换，结构照抄。

## 玩法
- 正方形场地，点击 / 触摸地面让光球移动过去；碰到金币得分，金币定时刷新，45 秒一局。
- 数值全部在 `src/data/game.ts`。

## 结构（新游戏照此组织）
- 模拟（不碰 DOM / three，可在 Worker 跑）：`world.ts` 状态，`systems.ts` 每步按顺序运行的系统，
  `commands.ts` 命令表（唯一改状态的入口），`events.ts` 事件种类，`sim.ts` 固定步长循环 + 状态哈希。
  `tsconfig.sim.json` 证明模拟不依赖 DOM / three。
- 表现：`view.ts`（WebGPURenderer + TSL 材质，按 `loop.alpha` 插值），`hud.tsx`（Preact + signals），
  `main.ts` 接线：输入 → 命令，事件 → 特效 / 界面。
- 测试：`sim.test.ts` 每条规则一个测试 + 回放测试；`e2e/smoke.spec.ts` 浏览器冒烟。
- 没有 WebGPU 时显示「需要最新版浏览器」。`#webgl` 是测试用开关（云端和 CI 没有 WebGPU）。
