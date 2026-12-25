# 交接文档（系统地图）

给新接手的会话或同学：先读本文和 [`CONTRIBUTING.md`](../CONTRIBUTING.md)，再按需读下面链接的细则。
本文是「地图」，细节以代码、`docs/STATUS.md`（英文，当前状态）和 `games/bastion3d/DESIGN.md`（中文，玩法和数值的目录，正文按系统分在 `design/` 下）为准。

## 0. 分工

- **用户**：定做什么和玩法方向，验收，平时玩 Tauri 桌面版 exe。能撤回的取舍由 AI 按推荐先做再汇报，只有花钱、
  删不回来、改玩法方向才先问用户（[`rules/workflow.md`](rules/workflow.md)）。
- **云端 Claude**：分析、写设计，能在云端做的代码改动走 PR，检查通过后合进 main；没有显卡。
- **本机远程 Claude Code 会话**：在用户电脑上用真显卡看画面、截图对比、测帧数、打包 exe，云端直接发消息给它。
- **本机 Codex**：有额度时接整块的新功能，照信箱 [`docs/collab/`](collab/README.md) 的指令干活，直接推 main。
  信箱只给 Codex 用。
- **Neon**：另一个 AI 工具，写分析，在自己的分支上试改给用户对比。
- 大家都照 `CLAUDE.md`、`docs/rules/` 做事；待办只记在 [`bastion3d_review_and_roadmap.md`](bastion3d_review_and_roadmap.md)，
  清理规则见 [`rules/housekeeping.md`](rules/housekeeping.md)。提 PR 前的自查清单见 [`AUDIT.md`](AUDIT.md)。

## 1. 项目是什么

- 单仓库（npm workspaces），唯一的游戏是 `games/bastion3d`：**尸潮孤城 3D**，魔兽争霸 3 风格的
  殖民地生存 + 尸潮塔防，3000 只僵尸同屏。
- 角色、建筑、地标和道具是随游戏打包的 GLB，新美术一律用 Tripo 生成；地面、树林远景和特效由代码生成，
  地面等贴图在启动时由 GPU 烘焙。
  音效、单位语音（中英两套）和音乐循环是 mp3 图集，环境声由 Web Audio 合成。
- 只支持电脑上的最新版浏览器（不做手机和触屏），渲染用 three 0.188 **WebGPURenderer + TSL**（不写 GLSL）；没有 WebGPU 的
  浏览器显示「需要最新版浏览器」，`#webgl` 用 WebGL 2 后端（云端测试都走它）。
- 发布：玩家用 Tauri 离线客户端（exe），在用户的 Windows 电脑上用 `npm run desktop` 打包，网页和模型都在 exe 里；`dist/` 不进仓库。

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
  `heroes/`、`gear/` 等二十多个目录，每个放什么见 [`src/README.md`](../games/bastion3d/src/README.md)。下文只写文件名。
- **数据和逻辑分离**：所有数值在 `games/bastion3d/src/data/*.ts`；`design.test.ts` 等测试核对设计文档（DESIGN.md 和
  `design/*.md`）里的数字与数据表一致，所以改数值要同时改设计文档。
- 大量实体用 `core` 的 packed 存储（僵尸 `zombies.ts`），实体之间只用 branded 整数 id（`ids.ts`）。
- 共享包在 `packages/`（core、input、render、procgeo、figure、brute、sfx、rts、devtools），
  每个包的 README ≤ 40 行写导出 API；游戏只写规则、数据、内容。文件索引：`npm run codemap` 生成 `docs/CODEMAP.md`。

## 3. 各系统速查（bastion3d，路径相对 `games/bastion3d/src/`）

| 系统 | 规则 / 模拟 | 数据 | 表现 / UI | 说明 |
|---|---|---|---|---|
| 地图生成 | `map-gen.ts` `wide-paths.ts` `relief.ts` `ramps.ts` | `data/map.ts` `data/terrain.ts` | `world.ts` `ground.ts` `water-view.ts` | 种子 + 大小 + 水域 + 地势；大厅预览在 `preview-worker.ts` 后台生成 |
| 中立领地 | `world/domain-plan.ts` `domain-ground.ts` `scenario/domain-fill.ts` `domain-dress.ts` `clearing.ts` | `data/domains.ts` `domain-dress.ts` | `world/dress-view.ts` `minimap/minimap-domains.ts` `fx/domain-watch.ts` | 每个中立阵营占一整片地：地形前选址，图层解析时摆放；`gDomain` 是每格归属；规则见 `design/maps.md` |
| 精选地图图层 | `scenario/layer-gen.ts` `sites.ts` `triggers.ts` `map-spawn.ts` | `data/map-layer.ts` `data/map-layers-a.ts` `data/map-layers-b.ts` | `scenario/site-view.ts` `site-props.ts` `zone-tex.ts` `fx/present-map.ts` | 每张精选地图一份纯数据图层：地标占领、固定营地 / 首领、地面区域、夜间事件；格式见 `design/maps.md` |
| 经济 / 建造 | `buildings.ts` `site.ts` `upgrade.ts` `repair.ts` | `data/buildings.ts` `data/upgrades.ts` | `building-view.ts` `site-view.ts` `place.ts` | 选中指挥中心才出建造页；拖动成排建造；工地是脚手架 + 淡色轮廓，实体逐渐显现 |
| 商店 / 物品 | `hero-shop.ts` `hero.ts`（6 格装备、6 格背包、3 格消耗品；`units/power.ts` 战力） | `data/items.ts` | `hud/hero-card.ts` | 商店附近买卖、净化；锻造随地可用 |
| 士兵 / 指令 | `unit-step.ts` `train.ts` `projectiles.ts` | `data/units.ts` | `unit-view.ts` `order-marker.ts` `rally-view.ts` | 魔兽式 M/A/S/H/P 指令（`packages/rts` 的 orders） |
| 英雄 | `hero.ts`（等级、背包、`heroDef` 汇总属性；`G.hero.kind` 查 `HEROES` 得单位、技能、天赋、神器） | `data/hero.ts` | `hero-view.ts` `hud/hero-panel.tsx` | 四位英雄（守夜人、铸铁守卫、烈刃剑圣、霜誓骑士），祭坛按种类列出，首次召唤定下种类，死亡可复活 |
| 技能 / 天赋 | `hero-skills.ts` | `data/skills.ts` | `hero-rites.ts` `rites-*.ts` `skill-fx.ts` `hud/skill-text.ts` | 每位英雄五个技能（热键 Q W E D R）和四档天赋，数值和规则见 `design/heroes.md` |
| 战斗属性 | `combat-stats.ts` | 各单位表 | `float-text.ts` | 护甲、暴击、闪避；伤害飘字可在设置里关 |
| 僵尸 / 波次 | `zombie-step.ts` `waves.ts` `flow.ts` | `data/zombies.ts` `data/game.ts` | `zombie-view.ts` `crowd-*.ts` | 流场寻路；第 k 波血量 × (1 + 0.25(k−1))；第 9 波尸王 + 全图苏醒总攻 |
| 营地 / 尸潮夜晚 | `camps.ts` `guard.ts` `night.ts` `rewards.ts` | `data/camps.ts` `data/night.ts` | `night-view.ts` `hud/wave-banner.tsx` | 中立营地守卫有拴绳；波前入夜，僵尸更强、视野变小；精英和腐化巨尸领队 |
| 视野 / 战争迷雾 | `vision.ts`（粗格 explored / visible，每 `VISION.step` 步更新，存档） | 各单位表 `sight`、`data/game.ts` `VISION` | `minimap-draw.ts` `picking.ts` | 小地图未探索全黑、视野外变暗并隐藏僵尸；视野外僵尸不能选中；主画面不加迷雾；地图选项「战争迷雾」可关 |
| 装备一期 | `loot.ts` `gear.ts` `pickup.ts` | `data/loot.ts` `data/quality.ts` `data/affixes.ts` | `loot-view.ts`（宝石 + 品质光柱）`loot-hover.ts`（悬停说明）`loot-labels.ts`（Alt 名字） | 5 种品质、物品等级、随机词条、保底 |
| 装备二期 | `legend.ts` `sets.ts` `forge.ts` `gems.ts` `devour.ts` `artifact.ts` | `data/legend.ts` `data/sets.ts` `data/forge.ts` `data/forge.ts` `data/growth.ts` `data/artifact.ts` | `present-gear.ts` | 传奇特效、套装、锻造、宝石、成长（嗜血之刃 / 噬魂匣）、神器晨星之弓 |
| 局外传承 | `legacy.ts` `legacy-gear.ts` `tree.ts` `codex.ts` | `data/legacy.ts` `data/trials.ts` `data/codex.ts` | `hud/legacy-panel.tsx` `hud/trial-panel.tsx` `hud/codex-panel.tsx` | 碎片、3 格传家宝仓库、天赋树、试炼 1–10（每两级叠一条规则）、图鉴；存在单独的 IndexedDB 库 |
| 存档 | `save.ts` `save-store.ts` | — | `hud/screens.tsx` | 存档位：浏览器用 IndexedDB，桌面版由 Rust 写成本机文件（`src-tauri`）；切后台自动存；改存档结构要升 `SAVE_VERSION` |
| 设置 | `prefs.ts` `keymap.ts`（只影响表现，不进存档） | `data/settings.ts` `data/bindings.ts` | `hud/settings.tsx` `hud/settings-keys.tsx` | 画质、界面缩放、镜头速度、血条、光柱过滤、镜头震动、飘字、四路音量、改键、鼠标锁定、切走自动暂停 |
| 音乐 / 音效 | — | — | `music-view.ts` `sound.ts`，合成器在 `packages/sfx` | 白天舒缓、夜晚低沉、尸王战斗乐；鸟鸣 / 虫鸣环境声；音频文件和来源在 `assets/sfx/` |
| 尸潮基地与军团 | `ai/horde-*.ts` `buildings/nests.ts` `legion/production.ts` `legion/wave.ts` | `data/horde-sites.ts` `data/horde-industry.ts` `data/legion.ts` | `legion/view.ts` `legion/sites.ts` | 五档难度都有：三种资源、扩巢、研究、练军团和首领；规则见 `design/horde-rts.md` |
| 城堡与招募 | `ai/city-walls.ts` `ai/contracts.ts` `buildings/train.ts` | `data/city-plan.ts` `data/lords.ts` | — | 副官修城墙城门、派巡逻、招雇佣兵；雇佣兵营和首领祭坛；见 `design/castle.md` |
| 多语言 | `i18n/t.ts` | `i18n/en/en.json` | 设置 → 界面 → 语言 | 中文是原文，英文按整句查表；规则见 `docs/notes/i18n.md` |
| 界面 | — | — | `hud/*.tsx`，样式 `style/*.css`（调色板变量在 `style/base.css`） | Preact；锻铁风格顶栏 + 底部控制台（小地图 / 选中面板 / 4×4 指令卡） |

### 模型、骨骼、动画

- 士兵和尸潮外观全部是标准 glTF 蒙皮，所有画质都用同一套 Tripo 模型。工具和流程在 `games/bastion3d/tools/characters/README.md`。
  `figure-glb.ts` 加载模型，`skin-palette.ts` 把四段动作转为半精度矩阵贴图，同款角色实例化绘制。
  每个模型旁有约 1250 面的 `.lod` 索引（`tools/characters/crowd-indices.mjs` 生成），远处的僵尸和所有阴影用它画，
  顶点、蒙皮和材质与近景共用（`figure-lod.ts`）。
  `tools/characters/takes.mjs` 保存每个角色的选段、命中帧和混合权重。重烘前按同目录 README 设置 MOTION_REFERENCE。
  `ensemble.mjs` 从旧骨架的原始 GLB 重做上身动作，禁止叠烘。
  `clip-motion.ts` 在载入时细调旧英雄、食尸鬼和原尸王的上身动作，保留技能和命中时序。
- 建筑都是 Tripo GLB（`building-glb.ts` 载入，`building-models.ts` 按名字取；Node 测试不载资源，用 1 米方块代替）。
  城墙段用 `wall-models.ts` 拼装（木桩是 `packages/procgeo` 的 `stakeGeo`）。
- 角色烘焙沿用 `packages/figure` 的骨架：部件编号躯干 0、头 1、上臂 L/R 2/3、大腿 L/R 4/5、武器 6、前臂 + 手 L/R 7/8、
  小腿 + 靴 L/R 9/10，枢轴 `FIG_PIV`（胖子 `FPIV`、盾卫 `GUARD_RIG`，在 `data/rig-pivots.ts`）。动作源表在
  `data/pose.ts`、`data/firebearer-pose.ts`、`data/hero-pose.ts` 和 `data/motion/`，由 `performance.mjs` 烘成片段。
- 蒙皮 GLB 英雄与召唤物（守夜人 `hero`、铸铁守卫 `iron`、烈刃剑圣 `blademaster`、霜誓骑士 `lichking`、食尸鬼 `ghoul`）
  不走人群：均是 Hunyuan3D + Mixamo 蒙皮 GLB（`ranger.glb` + `ranger-bow.glb`、`iron-guard.glb` + `iron-hammer.glb` +
  `iron-shield.glb`、`blademaster.glb` + `blade-sword.glb`、`frost-knight.glb` + `frost-sword.glb`、`ghoul.glb`），
  武器/盾牌按正交基挂在 `hand_l` / `hand_r` / `forearm_l` 骨骼，由统一的 `hero-glb-view.ts`（URL 表 `hero-glb-urls.ts`）
  用 GLTFLoader + meshopt 在 `warmUp` 前载完（`prepare.ts`）。动作选择、同步和两层淡入淡出在纯逻辑 `hero-glb-anim.ts`
  （`hero-glb-anim.test.ts`），数值全在 `data/hero-glb.ts`。
- 森林的活松树是 Hunyuan3D 冷杉 GLB（`assets/models/fir.glb`，节点 `lod0` 1200 面 / `lod1` 300 面，512² KTX2）：
  `fir-glb.ts` 载入后烘焙到程序化松树的高度（`PINE_H`，同一实例矩阵），在 `world.ts` 种树前 await；45 m 内 lod0，
  80 m 内 lod1，再远、阴影和地图外一圈仍是 `tree-geo.ts` 的程序化松树。颜色经 `GRADE` 压暗，积雪按法线朝上程度
  （`SNOW_UP`）。源图、`tools/build.mjs`（减面、LOD、压缩）和 `tools/view.mjs`（多角度预览）在仓库外 `D:\hunyuan_tree`。
- 冰霜巨龙使用 `frost-wyrm.glb` 和独立骨架。`wyrm-glb.ts` 按速度混合飞行和悬停，在头颈上叠加吐息，
  `wyrm-motion.ts` 用下颌的 Mouth 挂点同步吐息起点。模型和动作由 `dragon.mjs` 制作。
- 管线：加性实例特效统一走 `glowFamily`（`glows.ts`，一个程序，按 uniform 选分支），`surfMat` 的种类和参数
  都是 uniform（首领全身一个程序）。新加特效先放进 `GLOW`，不要再单独建材质。
- 通道约定：士兵 b0 行走、b1 攻击、b2 后坐，b3 = 风格 id（弩 0、步枪 1、英雄 2）+ 受击 × 0.4（两个值打包在
  一个通道，比较脆弱，新增风格或通道前先改编码）；僵尸 b0 是受击闪白。实例顶点缓冲已用 6 个，上限 8。
- 动作源表的检查走 CPU：`packages/figure/src/fk.ts` 的 `evalPosePoint` / `zeroPose` / `armClash` 断言握持和手臂不穿胸
  （`pose.test.ts`）；模型的面数上限和 `.lod` 由 `crowd-glb.test.ts` 检查。
- 调试：控制台 `__gallery()` 摆出全部模型，`__showcase` / `__zshow()` / `__heroCast` / `__view`（都在 `gallery.ts`），
  `#units` 看单位。规则测试只允许文件名带 gallery / fixture / selftest 的视图文件写模拟状态。
- 只有英雄有会动的披风，士兵没有；胖子首领的砍刀绑在左前臂上，截图里不太清楚，未处理。

### 特效与光照

- 英雄大技能（震地、盾墙、破晓、霜冻新星等）：`heroes/hero-rites.ts` 调度，`hero-stage.ts` 是共用的实例池和会留痕的地面，
  四位英雄各一个 `rites-*.ts`，节奏和震动在 `data/hero-rites.ts`；底座 `fx/fire-stage.ts` 与焚山之主共用。
- 技能特效：`skill-fx.ts`，外观数值 `data/skill-fx.ts`，用 `packages/render` 的 `FxInstances`（叠加混合 + 实例池，
  每个池一个 draw call）。**注意**：`positionNode` 在实例变换之后生效，形状变化要写在 CPU 侧的形状回调里，不能写进着色器。
- WebGPU 每个着色阶段最多 16 张采样纹理；地面已用数组纹理压到 12 张。冒烟测试会检查，新加材质时留意。
- 白天色调 `data/weather.ts`，夜晚 `night-view.ts`，天气（雨 / 雪 / 雾）`weather-view.ts`，雨天地面粗糙度有下限。
- 其他：受击闪白、倒塌冒烟火星（`data/event-fx.ts`）、移动指令标记、波次横幅、镜头震动（可关）。
- 所有管线在开局前 `warmUp` 预编译，游戏中不允许再编译着色器（e2e 预算测试检查）。

## 4. 平衡、已知问题和没做的

- 平衡：`npm run playtest -- --seeds 1-8` 让脚本玩家（`autoplay.ts`）按简单到噩梦四档整局对战（地狱加 `--diffs 2.5`），最新结果写在
  `docs/STATUS.md` 的 Numbers 一节；改了波次、僵尸、塔、英雄或经济之后要重跑并更新那里。
- 已知问题和还没做的事都在 [`bastion3d_review_and_roadmap.md`](bastion3d_review_and_roadmap.md)，底层注意点（V8 隐藏类、
  热路径装箱等）见 `docs/STATUS.md` 的 Known issues 一节。
