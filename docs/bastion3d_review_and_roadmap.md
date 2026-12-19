# Bastion3D 待办清单

本文是 bastion3d 唯一的待办清单：只记还没做的事，做完就删掉那一条（经过写进 `CHANGELOG.md`，细节在 `git log`）。
设计和数值以 `games/bastion3d/DESIGN.md` 和 `design/` 为准；清理规则见 [`docs/rules/housekeeping.md`](rules/housekeeping.md)。
2026-12-19 整理：已完成的条目和当初的分析都删了，要查当时怎么想的看 `git log -- docs/bastion3d_review_and_roadmap.md`。

不变的约束：

1. **天气保持轻量**：不做动态暴风雪、保暖值、燃料这类生存机制，天气只是地图风味。
2. **副官服务「只想操英雄」的玩家**：打开副官也能顺畅通关；玩家命令永远优先，副官让路。
3. **多阵营单独设计**：人类对手等写在 [`design/faction-ai.md`](../games/bastion3d/design/faction-ai.md)，不和修 Bug 混排。

## 一、等用户定的

| 事项 | 在哪 | 要定什么 |
|---|---|---|
| 装备重构 | [`design/gear-rework.md`](../games/bastion3d/design/gear-rework.md) 第 12、13 节 | 第 13 节的取舍；第 1 步（实时刷新和快捷操作）不等取舍可以先做 |
| 界面顺手度复查 | [`design/ui-review.md`](../games/bastion3d/design/ui-review.md) | 挑先做哪几条，再发信箱；装备区重排、Esc 不再退队等五条要用户表态 |

## 二、玩法与内容

1. **内容扩充三包**（进行中，信箱 C-045 起）：[`design/content-expansion.md`](../games/bastion3d/design/content-expansion.md)、
   [`design/content-buildings.md`](../games/bastion3d/design/content-buildings.md)。每包两边 AI 都会用、探针不变差再做下一包。
2. **近战英雄装备平衡**：自动脚本种子 17 没召唤四位英雄，以后对比要把没召唤的局单列，并控制接敌时间。
3. **战利品箱**：地面装备回收的最后一项，还没做。
4. **求援标点和其他人类对手**：见 `design/faction-ai.md`。人类对手要先做第三节第 1 条里的统一阵营视图和阵营无关的
   城建和军队。
5. **纯视觉天气开关**（可选）：天气只换画面不改数值。

## 三、AI

1. **框架补强**：[`design/ai-framework-review.md`](../games/bastion3d/design/ai-framework-review.md) 第 4 节第 2–7 条：
   考量曲线和调试面板、粗网格影响图、统一阵营视图、阵营无关的城建和军队、轻量战斗估算、离线自动调参。
   建议按这个顺序做；第 1 条（阶段计划表）已做，按风格和难度换表也已做。
2. **全托管难度**：噩梦前期打野晚、第二座兵营晚、前四个种子中后期失守，复盘征兵和塔防投入的取舍；手动强攻尸巢要不要
   可选的撤退辅助（玩家手动优先）。数据见 [`design/ai-research.md`](../games/bastion3d/design/ai-research.md)。
3. **平衡测试机器人 `dev/autoplay.ts`**（只给 `npm run playtest` 用，玩家碰不到）：只会造部分建筑，不会驻防、拆毁、
   升级石墙；一次升级失败就跳过其余建筑；`spot()` 同步穷举最多 512 次；目标表 `GOALS` 在模块级，不进存档和状态哈希。
   改用副官的选址后这些都会消失。
4. **C-061 AI 平衡**：Codex 暂停中，见信箱。

## 四、性能与包体

1. **3000 尸潮最高档 CPU 渲染 1.8 → 2.8 毫秒**（R-129，建筑动画和渔港侧炮两次提交之后），帧数仍 59.9。
   要真显卡对比提交 `c03d156`、`6e2be8f` 前后。
2. **贴图显存**：模型里 292 张 webp，134 张 2048²，全部不压缩约 3.6 GB 显存（估算）。改 KTX2 压缩纹理能降到约四分之一，
   2K 分辨率不变；要真显卡核对画质。
3. **单文件 167 MB**：模型以 base64 内嵌，多三分之一体积，启动时整段解码。离线版可以改成模型单独存放（exe 体积变化
   不大，启动更快、内存更少）。
4. **仓库 1.37 GB**：每件 Tripo 原件 15–20 MB 直接进 git。用户 2026-12-19 定不用 LFS，截图验收后只留「后」图
   （`docs/rules/housekeeping.md`）。
5. **显存细项**：`zombie-view.ts` 稀有怪种不必按 `MAXZ × 3 LOD` 预分配；`grass.ts` 没用的 `instanceMatrix`；最低画质关 MSAA。
6. **大图**：`giant` 图的 `ground.ts` 是一整块网格，可分块做视锥剔除；`sim.bench.ts` 补默认地图和 `giant` 场景。
7. **存档**：派生网格（`fDist` / `fNext` / `gBld` / `gClaim`）读档时重算不必保存；`save-pack.ts` 补切片越界校验。
8. **`ModelInstances`**：`withAttributes` 包出的几何体包装可能没释放（低优先级；扩容本身没有泄漏）。
9. **测试**：`npm run bench` 在 Node 22 上有两项不过（L4 和英雄大脑的每步分配预算），CI 的 Node 上通过，
   要查是版本差异还是真的超了。
10. **不做**：熄灭的点光源不要设 `visible = false` 或移出场景，光源数一变所有材质要重编译（管线已到 80 上限），
    只在固定光池里改亮度（`light-pool.test.ts`）。

## 五、美术与模型

1. **截图自动对比**：远程会话按固定场景截图，和上一版自动生成差异图，改界面和美术时自己验收，只把有差异的几张
   给用户看（`docs/rules/workflow.md`）。要真显卡，交给用户电脑上的远程会话做。
2. **真机遗留**：G2 头部、胸部特写裁掉角尖（`e2e/shots.spec.ts` 的 `CLOSE`）；G6 预算测试只在 `BUDGET_LOG=1` 时
   打印管线数。G1、G3、G5 是当初程序化骑士的问题，骑士已换成 glb，真机截图确认不在了就删掉这一条。
3. **第一次开局的着色器编译**：新 exe 第一次开局要在加载界面等约 35 秒（RX 9070 XT，WebView2），以后约 10 秒。
   显卡进程逐个编译管线，可试 `createRenderPipelineAsync` 并行预编译；以前试过的 `compileAsync` 和没采用的原因见
   `docs/notes/three.md`。

## 六、旧交接文档里的未做项（2026-12-19 从 `docs/HANDOFF.md` 移来，未复核）

- 大件掉落的慢动作加镜头拉近，以及设置里的关闭开关。
- 图鉴的外观奖励（头像框、光柱颜色），现在只给碎片。
- 觉醒装备的新外观和特效，现在只有横幅、改名和数值。
- 噬魂匣吞满后设计是玩家选一条词条锁定，现在自动锁最强的；试炼规则设计是每级一条，现在每两级一条。
- 局外解锁新英雄、掉落池、建筑蓝图。
- 传承记录的版本号仍是 1，新字段靠读取时合并默认值补上；结构再改大就该升版本。
- 「挤过树」会让卡住的胖尸短时间和树模型重叠。
- 技术方向：模拟搬进 Worker、僵尸群改 TSL compute，都等到单步超预算再做。
