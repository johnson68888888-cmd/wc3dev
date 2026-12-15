# 交接文档（2026-12-08）

给接手主导开发的同学（人工）：先读本文和 [`CONTRIBUTING.md`](../CONTRIBUTING.md)，再按需读下面链接的细则。
本文是「地图」，细节以代码、`docs/STATUS.md`（英文，当前状态）和 `games/bastion3d/DESIGN.md`（中文，玩法和数值的目录，正文按系统分在 `design/` 下）为准。

## 0. 分工

- **主导开发**：新同学（人工，走 PR 流程）。决定做什么功能、怎么做。
- **AI 会话**：和人工一样走 PR 流程（见 `CONTRIBUTING.md` §2），检查通过后合并进 main。AI 自动加载 `CLAUDE.md`，
  本文和 `CONTRIBUTING.md` 是给人读的，AI 不必先读。
- **代码质量和性能**：云端审计已停用（2026-12-13）；提 PR 前的自查清单见 [`AUDIT.md`](AUDIT.md)，待修问题和排期见
  [`bastion3d_review_and_roadmap.md`](bastion3d_review_and_roadmap.md)。

## 1. 项目是什么

- 浏览器 3D 游戏合集（单仓库，npm workspaces）。主力是 `games/bastion3d`：**尸潮孤城 3D**，魔兽争霸 3 风格的
  殖民地生存 + 尸潮塔防，3000 只僵尸同屏。
- 模型既有代码拼装的几何体，也有随游戏打包的 GLB。贴图可以随模型加载，也可以在启动时由 GPU 烘焙。
  音乐和音效由 Web Audio 实时合成。
- 只支持电脑上的最新版浏览器（不做手机和触屏），渲染用 three 0.187 **WebGPURenderer + TSL**（不写 GLSL）；没有 WebGPU 的
  浏览器显示「需要最新版浏览器」，`#webgl` 用 WebGL 2 后端（云端测试都走它）。
- 发布：玩家用 Tauri 离线客户端（exe），在用户的 Windows 电脑上从 `dist/bastion3d.html` 打包；`dist/` 不进仓库。

## 2. 架构（一页版）

细则：`docs/rules/architecture.md`（模拟、命令、存档、Worker）、`docs/rules/performance.md`（预算、热路径）。

```
输入 / UI / AI / 测试 ──命令 command()──▶ 模拟 sim（固定 20 Hz，纯 TS，无 DOM / three）
                                           │ 状态 G.* + 每步事件队列
                                           ▼
                           表现层 present.ts ──▶ 特效 / 音效 / 飘字 / 横幅 / 视图插值绘制
```

- **命令是唯一改状态的方式**（`commands.ts`，每种命令一处 `validate` + `apply`），全部记录，
  同种子 + 同命令 ⇒ 同 `stateHash()`。回放、存档、bug 复现、平衡脚本都靠它。
- **模拟里禁止** `Math.random` / `Date.now` / 访问 DOM 或 three；随机数用 `sim-rng.ts` 里按子系统分开的种子流。
  `tsconfig.sim.json` 和 `scripts/rules.test.ts` 会强制检查。
- **事件驱动表现**：模拟只发事件，`present.ts` / `present-gear.ts` 把事件变成特效（配方表 `data/event-fx.ts`，
  播放 `fx-play.ts`）、声音和 UI 提示。
- **源码按系统分目录**（2026-12-14 起）：`games/bastion3d/src/` 下 `sim/`、`world/`、`buildings/`、`units/`、`zombies/`、
  `heroes/`、`gear/` 等 20 个目录，每个放什么见 [`src/README.md`](../games/bastion3d/src/README.md)。下文只写文件名。
- **数据和逻辑分离**：所有数值在 `games/bastion3d/src/data/*.ts`；`design.test.ts` 等测试核对设计文档（DESIGN.md 和
  `design/*.md`）里的数字与数据表一致，所以改数值要同时改设计文档。
- 大量实体用 `core` 的 packed / SoA 存储（僵尸 `zombies.ts`），实体之间只用 branded 整数 id（`ids.ts`）。
- 共享包在 `packages/`（core、input、render、procgeo、kit、figure、brute、sfx、rts、devtools），
  每个包的 README ≤ 40 行写导出 API；游戏只写规则、数据、内容。文件索引：`npm run codemap` 生成 `docs/CODEMAP.md`。

## 3. 各系统速查（bastion3d，路径相对 `games/bastion3d/src/`）

| 系统 | 规则 / 模拟 | 数据 | 表现 / UI | 说明 |
|---|---|---|---|---|
| 地图生成 | `map-gen.ts` `wide-paths.ts` `relief.ts` `ramps.ts` | `data/map.ts` `data/terrain.ts` | `world.ts` `ground.ts` `water-view.ts` | 种子 + 大小 + 水域 + 地势；大厅预览在 `preview-worker.ts` 后台生成 |
| 精选地图图层 | `scenario/layer-gen.ts` `sites.ts` `triggers.ts` `map-spawn.ts` | `data/map-layer.ts` `data/map-layers-a.ts` `data/map-layers-b.ts` | `scenario/site-view.ts` `site-models.ts` `zone-tex.ts` `fx/present-map.ts` | 每张精选地图一份纯数据图层：地标占领、固定营地 / 首领、地面区域、夜间事件；格式见 `design/maps.md` |
| 经济 / 建造 | `buildings.ts` `site.ts` `upgrade.ts` `repair.ts` | `data/buildings.ts` `data/upgrades.ts` | `building-view.ts` `site-view.ts` `place.ts` | 选中指挥中心才出建造页；拖动成排建造；工地是脚手架 + 淡色轮廓，实体逐渐显现 |
| 商店 / 物品 | `hero-shop.ts` `hero.ts`（6 格装备、6 格背包、3 格消耗品；`units/power.ts` 战力） | `data/items.ts` | `hud/hero-card.ts` | 商店附近买卖、净化；锻造随地可用 |
| 士兵 / 指令 | `unit-step.ts` `train.ts` `projectiles.ts` | `data/units.ts` | `unit-view.ts` `order-marker.ts` `rally-view.ts` | 魔兽式 M/A/S/H/P 指令（`packages/rts` 的 orders） |
| 英雄 | `hero.ts`（等级、背包、`heroDef` 汇总属性；`G.hero.kind` 查 `HEROES` 得单位、技能、天赋、神器） | `data/hero.ts` | `hero-view.ts` `hud/hero-panel.tsx` | 目前一种英雄「守夜人」，祭坛按种类列出，首次召唤定下种类，死亡可复活 |
| 技能 / 天赋 | `hero-skills.ts` | `data/skills.ts` | `skill-fx.ts` `skill-mats.ts` `hud/skill-text.ts` | 穿刺箭 W、火雨 D、光环、本能、终极破晓 T；天赋 3/5/7/9 级二选一；只有冷却没有法力 |
| 战斗属性 | `combat-stats.ts` | 各单位表 | `float-text.ts` | 护甲、暴击、闪避；伤害飘字可在设置里关 |
| 僵尸 / 波次 | `zombie-step.ts` `waves.ts` `flow.ts` | `data/zombies.ts` `data/game.ts` | `zombie-view.ts` `crowd-*.ts` | 流场寻路；第 k 波血量 × (1 + 0.25(k−1))；第 9 波尸王 + 全图苏醒总攻 |
| 营地 / 尸潮夜晚 | `camps.ts` `guard.ts` `night.ts` `rewards.ts` | `data/camps.ts` `data/night.ts` | `night-view.ts` `hud/wave-banner.tsx` | 中立营地守卫有拴绳；波前入夜，僵尸更强、视野变小；精英和腐化巨尸领队 |
| 视野 / 战争迷雾 | `vision.ts`（粗格 explored / visible，每 `VISION.step` 步更新，存档） | 各单位表 `sight`、`data/game.ts` `VISION` | `minimap-draw.ts` `picking.ts` | 小地图未探索全黑、视野外变暗并隐藏僵尸；视野外僵尸不能选中；主画面不加迷雾；地图选项「战争迷雾」可关 |
| 装备一期 | `loot.ts` `gear.ts` `pickup.ts` | `data/loot.ts` `data/quality.ts` `data/affixes.ts` | `loot-view.ts`（宝石 + 品质光柱）`loot-hover.ts`（悬停说明）`loot-labels.ts`（Alt 名字） | 5 种品质、物品等级、随机词条、保底 |
| 装备二期 | `legend.ts` `sets.ts` `forge.ts` `stones.ts` `curses.ts` `devour.ts` `quests.ts` `artifact.ts` | `data/legend.ts` `data/sets.ts` `data/forge.ts` `data/stones.ts` `data/curses.ts` `data/growth.ts` `data/quests.ts` `data/artifact.ts` | `present-gear.ts` | 传奇特效、套装、锻造、魂石、诅咒、成长（嗜血之刃 / 噬魂匣）、任务觉醒、神器晨星之弓 |
| 局外传承 | `legacy.ts` `legacy-gear.ts` `tree.ts` `codex.ts` | `data/legacy.ts` `data/trials.ts` `data/codex.ts` | `hud/legacy-panel.tsx` `hud/trial-panel.tsx` `hud/codex-panel.tsx` | 碎片、3 格传家宝仓库、天赋树、试炼 1–10（每两级叠一条规则）、图鉴；存在单独的 IndexedDB 库 |
| 存档 | `save.ts` `save-store.ts` | — | `hud/screens.tsx` | 存档位：浏览器用 IndexedDB，桌面版由 Rust 写成本机文件（`src-tauri`）；切后台自动存；改存档结构要升 `SAVE_VERSION` |
| 设置 | `prefs.ts` `keymap.ts`（只影响表现，不进存档） | `data/settings.ts` `data/bindings.ts` | `hud/settings.tsx` `hud/settings-keys.tsx` | 画质、界面缩放、镜头速度、血条、光柱过滤、镜头震动、飘字、四路音量、改键、鼠标锁定、切走自动暂停 |
| 音乐 / 音效 | — | — | `music-view.ts` `sound.ts`，合成器在 `packages/sfx` | 白天舒缓、夜晚低沉、尸王战斗乐；鸟鸣 / 虫鸣环境声；全部实时合成 |
| 界面 | — | — | `hud/*.tsx`，样式 `style/*.css`（调色板变量在 `style/base.css`） | Preact；锻铁风格顶栏 + 底部控制台（小地图 / 选中面板 / 4×4 指令卡） |

### 模型、骨骼、动画

- 人形用 `packages/figure`：11 个部件的层级骨骼（含肘、膝），GPU 上做前向运动学，实例化绘制（`Crowd`）。
  士兵和僵尸的姿势在 `soldier-pose.ts` / `zombie-pose.ts` / `crowd-pose.ts`，姿势表在 `data/pose.ts`、
  `data/zombie-pose.ts`；死亡倒地共用 `death-fall.ts`；`gait.test.ts` 检查走路时脚不打滑。
- 盾卫兵（`guardsman-model.ts`）使用 `hero-mat.ts` + `hero-look.ts`（材质分区）与 `guard-pose.ts` +
  `data/hero-pose.ts`（姿态表，`pose.test.ts` 测）。施法动作只在表现层，由 `hero-view.ts` 计时，技能特效等到出手那一帧才播放。
- 普通行尸 A 和普通胖尸的近景分别使用 Tripo 的 walker-a.glb（6040 个三角形）和 fatty.glb（5580 个三角形）。
  两者使用 1536 像素方形贴图。crowd-glb.ts 在预热前把 _PART 和 _BLEND 映射到 aPart 和 aPart2，分别沿用 FIG_PIV 和
  FPIV 动画。长外套行尸、其他变体、远景和阴影仍用程序模型。D:/tripo_fatty 的旧脚本只生成胖尸的 768 版。
- 僵尸精英 / 首领有各自模型（`zombie-elite-models.ts`、`zombie-brute-models.ts`），共用材质，不新增管线。
- 建筑用 `packages/kit` 部件拼装（`building-models.ts`、`tower-model.ts`、`wall-models.ts`、`altar-model.ts`）。
- 11 个部件编号：躯干 0、头 1、上臂 L/R 2/3、大腿 L/R 4/5、武器 6（挂在右前臂下）、前臂 + 手 L/R 7/8、
  小腿 + 靴 L/R 9/10、披风 11。枢轴 `FIG_PIV`，关节 `JOINT`。姿态全在 TSL 顶点着色器里算
  （`crowdPosition(FIG_PIV, poseFn)`），逐实例数据 `CrowdAnim`：ph、mode、mt、vr、b0..b3。
- 盾卫兵：关节平滑蒙皮（`figureGeo(…, { blend: true })` 加 `aPart2`，着色器 `{ blend: true }` 混两个部件的姿态），
  体型 `data/hero-builds.ts` → `figureRig`，材质用 `heroMats`。士兵仍是刚性（最多 400 个，不翻倍顶点计算）。
- 板甲用 `armorKit`（`packages/figure/src/kit*.ts`）：带倒角和厚度的分层壳 `shellGeo`，肩甲、头盔、胸甲、
  护腿、大剑等按参数复用；颜色和类别来自 `KitLook`。表面细节是 `ARMOR_DETAIL` 三平面贴图（钢 / 布 / 皮 + 符文遮罩，
  `assets/textures/armor-detail.webp`）。
- 蒙皮 GLB 英雄与召唤物（守夜人 `hero`、铸铁守卫 `iron`、烈刃剑圣 `blademaster`、霜誓骑士 `lichking`、食尸鬼 `ghoul`）
  不走人群：均是 Hunyuan3D + Mixamo 蒙皮 GLB（`ranger.glb` + `ranger-bow.glb`、`iron-guard.glb` + `iron-hammer.glb` +
  `iron-shield.glb`、`blademaster.glb` + `blade-sword.glb`、`frost-knight.glb` + `frost-sword.glb`、`ghoul.glb`），
  武器/盾牌按正交基挂在 `hand_l` / `hand_r` / `forearm_l` 骨骼，由统一的 `hero-glb-view.ts`（URL 表 `hero-glb-urls.ts`）
  用 GLTFLoader + meshopt 在 `warmUp` 前载完（`engine.ts`）。动作选择、同步和两层淡入淡出在纯逻辑 `hero-glb-anim.ts`
  （`hero-glb-anim.test.ts`），数值全在 `data/hero-glb.ts`。
- 森林的活松树是 Hunyuan3D 冷杉 GLB（`assets/models/fir.glb`，节点 `lod0` 1200 面 / `lod1` 300 面，512² webp）：
  `fir-glb.ts` 载入后烘焙到程序化松树的高度（`PINE_H`，同一实例矩阵），在 `world.ts` 种树前 await；45 m 内 lod0，
  80 m 内 lod1，再远、阴影和地图外一圈仍是 `tree-geo.ts` 的程序化松树。颜色经 `GRADE` 压暗，积雪按法线朝上程度
  （`SNOW_UP`）。源图、`tools/build.mjs`（减面、LOD、压缩）和 `tools/view.mjs`（多角度预览）在仓库外 `D:\hunyuan_tree`。
- 冰霜巨龙（`frostwyrm` 召唤）是 Hunyuan3D 静态 GLB（`assets/models/frost-wyrm.glb`，1 万面，1024² webp），`wyrm-glb.ts`
  载入后烘焙到龙的坐标系（头朝 +z，`WYRM_BODY` 记录肩、腕、尾、颈、嘴的位置）。没有骨骼：扇翅、甩尾、吐息低头都在
  顶点着色器里按 `WYRM_POSE` uniform 弯折；吐息起点按同样的低头算嘴的位置。和骑士一起在 `warmUp` 前 await。源文件在
  仓库外 `D:\hunyuan_wyrm`。
- 管线：加性实例特效统一走 `glowFamily`（`glows.ts`，一个程序，按 uniform 选分支），`surfMat` 的种类和参数
  都是 uniform（首领全身一个程序）。新加特效先放进 `GLOW`，不要再单独建材质。
- 看模型不用浏览器：`npm run shots` 用 `previewFigure` 在 CPU 上画 `shot-list.ts` 里每个模型的四面和各姿势。
- 通道约定：士兵 b0 行走、b1 攻击、b2 后坐，b3 = 风格 id（弩 0、步枪 1、英雄 2）+ 受击 × 0.4（两个值打包在
  一个通道，比较脆弱，新增风格或通道前先改编码）；僵尸 b0 是受击闪白。实例顶点缓冲已用 6 个，上限 8。
- 姿态测试走 CPU：`packages/figure/src/fk.ts` 的 `evalPosePoint` / `zeroPose` 复刻 GPU 的 FK，用来断言握持、
  落脚、倒地。**改了 `crowd-pose.ts` 必须同步改 `fk.ts`**。LOD 1、2 档跳过 `F.fine` 细节，三角形预算由
  `pose.test.ts` 和 `crowd-variants.test.ts` 检查，阴影用 LOD 2 代理。
- 调试：控制台 `__gallery()` 摆出全部模型，`__showcase` / `__zshow()` / `__heroCast` / `__view`（都在 `gallery.ts`），
  `#units` 看阴影代理。规则测试只允许文件名带 gallery / fixture / selftest 的视图文件写模拟状态。
- 只有英雄有会动的披风，士兵没有；胖子首领的砍刀绑在左前臂上，截图里不太清楚，未处理。

### 特效与光照

- 技能特效：`skill-fx.ts`，外观数值 `data/skill-fx.ts`，用 `packages/render` 的 `FxInstances`（叠加混合 + 实例池，
  每个池一个 draw call）。**注意**：`positionNode` 在实例变换之后生效，形状变化要写在 CPU 侧的形状回调里，不能写进着色器。
- WebGPU 每个着色阶段最多 16 张采样纹理；地面已用数组纹理压到 12 张。冒烟测试会检查，新加材质时留意。
- 白天色调 `data/weather.ts`，夜晚 `night-view.ts`，天气（雨 / 雪 / 雾）`weather-view.ts`，雨天地面粗糙度有下限。
- 其他：受击闪白、倒塌冒烟火星（`data/event-fx.ts`）、移动指令标记、波次横幅、镜头震动（可关）。
- 所有管线在开局前 `warmUp` 预编译，游戏中不允许再编译着色器（e2e 预算测试检查）。

## 4. 平衡

- `npm run playtest -- --seeds 1-8`：脚本玩家（`autoplay.ts`，建造计划 `data/autoplay.ts`）按四个难度整局对战，
  输出每难度每波的统计表。4 核约 40 秒跑 32 局。
  `--variant iron` 换成铸铁守卫（默认守夜人）；铸铁守卫目前偏弱，困难 4/8（见 STATUS.md）。
- 当前结果（16 个种子）：简单 / 普通 / 困难全胜，噩梦 5/16。第 3、6 波（腐化巨尸领队）是中期难点。
- 局限：脚本玩家不造墙、不打营地、不用装备和物品，结果偏保守（真人玩家更强）。
- **改了波次、僵尸、塔、经济之后必须重跑**，并把新结果写进 `docs/STATUS.md` 的 Numbers 一节。

## 5. 已知问题

- 英雄学习页 12 格已用满，再加锻造类按钮要换位置或分页。
- 传承记录的版本号仍是 1，新字段靠读取时合并默认值补上；结构再改大一点就该升版本。
- 「挤过树」机制会让卡住的胖尸短时间和树模型重叠。
- `leak.spec.ts` 切换地图的超时偶发过一次，重跑通过。
- 真实 GPU 上的性能还没测：云端只有软件渲染（SwiftShader），目前判断是 GPU 瓶颈、每帧 JS 只占几毫秒。
  需要在真机上开 `#perf` 截图确认，并在低配电脑上调 `DETAIL` 画质档位。
- 其余底层注意点（V8 隐藏类、热路径装箱等）见 `docs/STATUS.md` 的 Known issues 一节。

## 6. 设计稿里还没做的

- **更多英雄**（目前只有守夜人）及其专属神器。
- 局外解锁：新英雄、掉落池、建筑蓝图。
- 大件掉落的慢动作 + 镜头拉近，以及设置里的关闭开关。
- 图鉴的外观奖励（头像框、光柱颜色），现在只给碎片。
- 觉醒装备的新外观和特效，现在只有横幅、改名和数值。
- 与设计稿的差异：噬魂匣吞满后设计是玩家选一条词条锁定，现在自动锁最强的；试炼规则设计是每级一条，现在每两级一条。
- 技术方向（`docs/STATUS.md` Next）：模拟搬进 Worker、僵尸群改 TSL compute，都等到单步超预算再做。
