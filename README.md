# 浏览器 3D 游戏 demo（Three.js）

全部画面由代码生成：没有贴图文件，也没有外部模型。

开发规则见 [`CLAUDE.md`](CLAUDE.md)，当前进度见 [`docs/STATUS.md`](docs/STATUS.md)，文件索引见 [`docs/CODEMAP.md`](docs/CODEMAP.md)。

| 目录 | 内容 |
|---|---|
| `games/bastion3d/` | 尸潮孤城 3D：殖民地生存 + 尸潮塔防，3000 只僵尸同屏。设计文档见 `games/bastion3d/DESIGN.md` |
| `games/boss/` | 程序化 boss 模型展示 |
| `packages/` | 共享包：core（数学 / 随机 / 噪声）、procgeo、kit、figure、rts、devtools，各自有 README |
| `dist/` | 打包好的单文件游戏，可直接用浏览器打开 |

## 命令

```
npm install
npm run dev      # bastion3d 开发服务器（热更新），打开终端里显示的地址
npm run build    # 输出 dist/bastion3d.html、dist/boss.html
npm run check    # Biome + TypeScript + knip + Vitest 并行；全部通过只输出一行
npm run e2e      # Playwright 冒烟测试（先 build）
```

浏览器内测试：打开 `dist/bastion3d.html#test`（含性能测试，需要 GPU）或 `#test-quick`。
