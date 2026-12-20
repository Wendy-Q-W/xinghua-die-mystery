# 上传 GitHub 与在线试玩

本项目作者署名为 **Wendy-Q-W**。建议仓库名为 `xinghuadie`，使用自己的实际 GitHub 账户创建仓库。

## 网页上传

1. 解压 `xinghuadie-github.zip`。
2. 在 GitHub 创建一个空的 Public 仓库。项目已提供 README 和 LICENSE，创建时无需另外生成。
3. 进入解压后的 `xinghuadie/`，把内部文件和目录上传到仓库根目录。不要上传外层 ZIP 文件，也不要额外嵌套一层 xinghuadie 目录。
4. 文件较多时可以分批提交。请通过“显示隐藏文件”确认 `.github/`、`.gitignore`、`.gitattributes` 和 `.npmrc` 也已上传。

完整文件较多，使用 GitHub Desktop 添加本地目录并提交，可以一次上传全部文件。导出目录未附带旧工程的 .git 历史。

## 使用 Git

在解压后的 `xinghuadie/` 目录打开终端，执行以下命令。

```sh
git init
git add .
git commit -m "Initial open-source release"
git branch -M main
```

再把下面的 YOUR-ACCOUNT 换成实际账户名，仅在自己准备发布时执行。

```sh
git remote add origin https://github.com/YOUR-ACCOUNT/xinghuadie.git
git push -u origin main
```

作者署名已写入 README、package.json、许可证和游戏制作说明。Git 提交的作者身份采用你本机的 Git 账户配置。

## 在线试玩

1. 打开仓库 Settings → Pages，在 Build and deployment 中把 Source 设为 GitHub Actions。
2. 打开 Actions，选择 **Deploy GitHub Pages**，点击 Run workflow，使用 main 或 master 分支。
3. 工作流会安装依赖、检查、构建，然后发布 dist/。成功后可从工作流或仓库 Deployments 查看实际试玩链接。
4. 后续更新游戏，再运行同一工作流即可发布。CI 工作流会在 push 和 Pull Request 时自动检查。

该流程使用 GitHub 官方的 [Pages 自定义工作流](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。本地导出不会创建仓库或触发部署。

## 发布离线试玩

`release/index.html` 可直接离线打开。也可在仓库 Releases 中手动附加 `release/xinghuadie-offline.zip` 和 `release/xinghuadie-web.zip`，供玩家下载。

## 导出范围

导出包含完整运行源码、开发配置、锁文件、当前美术、来源记录、单元和端到端测试、设计题库与离线试玩。历史审计脚本、旧参赛包、会话记录、本机路径报告、依赖目录、测试产物与 Git 历史不在上传包内。

代码默认采用 MIT，图片及原始参考内容的许可范围单独记录在 ASSET_LICENSE.md。
