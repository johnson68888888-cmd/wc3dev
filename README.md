# 浏览器 3D 游戏 demo（Three.js）

全部画面由代码生成：没有贴图文件，也没有外部模型。Three.js r170 通过 import map 从 CDN 加载。

开发规则见 [`CLAUDE.md`](CLAUDE.md)：只用最新浏览器特性和最新版依赖，代码复用优先，现有代码按其中的迁移计划逐步改造。

| 目录 | 内容 |
|---|---|
| `bastion3d/` | 尸潮孤城 3D：殖民地生存 + 尸潮塔防，3000 只僵尸同屏。设计文档见 `bastion3d/DESIGN.md` |
| `boss/` | 程序化 boss 模型展示 |
| `lib/` | 共享库：程序化几何、建筑零件、人形群体模型、放置预览、开发截图（API 见 `lib/README.md`） |
| `serve.js` | 本地静态服务器 + 开发截图接口 |

## 运行
```
node serve.js 8765
```
然后打开：
- http://localhost:8765/bastion3d/ 现场拼装，适合调试
- http://localhost:8765/boss/boss.html

## 打包
```
node bastion3d/build.js
```
输出 `bastion3d/dist/bastion3d.html`，单文件，可以直接用浏览器打开。
