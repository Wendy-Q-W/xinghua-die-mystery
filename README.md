# **The Apricot Blossom Dossier**
# 杏花牒：残页疑云

**作者 · Wendy-Q-W**

一纸残篇藏旧事，半面铜镜照前身。

一款以松江古籍、晚明文人与跨越时空的告别为主题的中文悬疑解谜网页游戏。你将扮演研究生沈澈，对读三版残稿，拼合古镜，在文献的矛盾中查明一段被改写的往事。

![松江雨夜封面](release/media/cover-1366.jpg)

## 游戏特色

- **校勘解谜** — 对读三版文献，圈出异文，引用证据，选择推断。
- **合镜追忆** — 拼合半面铜镜，用镜光寻找三个时空异常。
- **雨中拾音** — 依照诗句奏成四声，在终章拆阅对应的杏花笺。
- **双结局** — 在结局重新执笔，探索另一种选择。
- **完整演出** — 雨夜与晨光场景、五位角色的八张透明立绘、程序合成配乐与雨声。
- **本地存档** — 自动保存进度，支持键盘、鼠标和触屏操作。

![人物图录](release/media/portraits.jpg)

## 直接试玩

下载本仓库后，用 Edge 或 Chrome 打开 [release/index.html](release/index.html)，即可离线游玩，无需安装开发环境。也可以解压 [离线试玩包](release/xinghuadie-offline.zip)，打开其中的 `index.html`。

点击画面，或按空格、回车、右方向键翻页。遇到选项时点击作答。右上角可开启声音、回顾对白和查看证据。声音默认关闭，静音也能完成谜题。

存档保存在当前浏览器。不同站点、文件位置和浏览器之间不会自动同步进度。浏览器禁止本地存储时，仍可在当前页面完成游玩。

[操作说明](docs/PLAY_README.txt) · [高清人物原图](docs/art/portraits-v2/index.html) · [美术生成记录](docs/art/portraits-v2/PROMPTS.md)

## 本地开发

需要 Node.js 24.x 和 pnpm 11.25.0。打包离线版另需 Python 3.12 或更高版本。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

浏览器访问终端显示的地址，默认是 `http://127.0.0.1:5173`。开发入口通过 HTTP 访问，直接双击试玩请使用 `release/index.html`。

游戏采用 TypeScript、Vite 和原生 DOM，无生产运行时依赖。所有游戏资源均在仓库内，运行时无需 API Key、远程字体或 CDN。开发依赖由 [pnpm-lock.yaml](pnpm-lock.yaml) 固定版本。

## 检查与打包

```sh
pnpm check
python scripts/package-demo.py
```

第一条依次执行严格类型检查、单元测试和生产构建。第二条生成可双击打开的离线 HTML、离线试玩 ZIP 和静态网站 ZIP。

| 命令 | 用途 |
| --- | --- |
| `pnpm dev` | 本地开发 |
| `pnpm typecheck` | TypeScript 类型检查 |
| `pnpm test` | 单元测试 |
| `pnpm build` | 构建静态网站至 dist/ |
| `pnpm preview` | 预览构建结果 |
| `pnpm test:e2e` | 四种视口的浏览器测试，需先构建 |
| `pnpm package:demo` | 生成离线与网站发布包，需先构建 |
| `pnpm export:github` | 导出经过筛选的 GitHub 项目文件和 ZIP |

首次运行浏览器测试需要安装 Playwright Chromium。

```sh
pnpm exec playwright install chromium
pnpm build
pnpm test:e2e
node scripts/check-portraits.mjs
node scripts/test-offline.mjs
```

Windows 可使用已安装的 Edge。在 PowerShell 中先执行 `$env:PLAYWRIGHT_CHANNEL = 'msedge'`。最后两项脚本分别检查八张立绘的出场与离线游戏完整流程。

最近一次本地验证通过 144 项单元测试和 178 项 Edge 浏览器测试，2 项仅适用于触屏的检查在桌面配置跳过。桌面 1366×768 和手机 375×667 模拟均完成双结局离线验证。实体手机、Safari 与 Firefox 尚未验证。GitHub Actions 配置需上传后在你的仓库中实际运行。

## 发布到 GitHub

[上传与 Pages 操作指南](docs/GITHUB_UPLOAD.md) 包含网页上传、Git 推送和部署步骤。

仓库附带自动检查工作流。上传到 `main` 或 `master` 分支及提交 Pull Request 时会执行检查、构建和 Chromium 浏览器测试，并保存试玩构建产物。

如需在线试玩，在仓库 Settings → Pages 中将 Source 设为 GitHub Actions，再到 Actions 手动运行 **Deploy GitHub Pages** 工作流。它只发布构建后的 `dist/`，支持项目仓库子路径。部署成功后，工作流会显示实际访问地址。

## 目录

```text
src/             游戏状态、剧情、谜题、界面、配乐与样式
public/          本地场景、人物、道具和图标
tests/           单元测试与浏览器测试
scripts/         检查、打包和 GitHub 导出工具
docs/design/     剧情与谜题设计，含运行时引用的题目数据
docs/art/        素材来源、参考图与生成记录
release/         可直接试玩的离线版本及截图
.github/         自动检查、Pages 部署及 Issue 模板
```

## 创作与署名

作者为 **Wendy-Q-W**。Codex 辅助代码、文案改编与测试，OpenAI ImageGen 参与插画与立绘制作，部分原设与场景来自制作人提供的 Gemini 美术记录和上传素材。配乐与音效通过 Web Audio 程序合成。

故事取材于陈继儒《杨幽妍别传》，现代人物、幻境、对白及谜题文献片段包含游戏改编。[完整署名与素材说明](CREDITS.md) · [素材清单](ASSET_MANIFEST.json)

## 开源与贡献

项目原创代码采用 [MIT License](LICENSE)，版权署名为 **Wendy-Q-W**。图片、原始美术及参考素材的适用范围见 [素材许可说明](ASSET_LICENSE.md)，它们未统一纳入代码的 MIT 许可。

欢迎通过 Issue 报告问题，或提交 Pull Request 改善游戏。[贡献指南](CONTRIBUTING.md) 说明本地验证方式及素材贡献要求。
