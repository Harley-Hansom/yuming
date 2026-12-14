# 上传 GitHub 与发布运行包

## 上传哪些文件

本目录就是源码仓库根目录。提交 README、backend、site、data、deploy、scripts、docs、许可证与根目录配置文件。保留隐藏的 `.gitignore` / `.gitattributes`。

不要把本次下载的两个完整旧项目、node_modules、机器上的 Go/Python 运行时、日志、运行中的 SQLite WAL/SHM、个人收藏 JSON 或服务器上的 `.user.ini` 放进去。构建后的 dist 已在 .gitignore 中排除。

压缩字库种子 data/fate.db.gz 是构建输入，应提交；构建恢复的 backend/fate 与 backend/fate_test.db 是生成物，不提交。

## 创建源码仓库

在 GitHub 新建空仓库，例如 `yuming`。为了与本地文件直接对应，创建页面先不要自动添加 README、.gitignore 或 LICENSE。

如果使用整理后的源码 ZIP，先解压，进入含 README.md 的目录。然后在 Git Bash 或终端执行：

```bash
git init -b main
git status --short
git add .
git diff --cached --stat
git commit -m "feat: add unified Yuming naming website"
git remote add origin https://github.com/YOUR_USERNAME/yuming.git
git push -u origin main
```

将 YOUR_USERNAME 与仓库名替换为自己的值；使用你已有的 GitHub 登录/凭据方式，不把 token 写到仓库文件或远程地址中。整理后的本地目录若已初始化 Git，首条 init 可跳过。若已有 origin，先 `git remote -v` 核对，避免重复添加或推送错仓库。

仓库内包含较多 Go 源文件，建议通过 Git 推送整个目录，避免网页分批上传遗漏隐藏文件或目录层级。

## 源码与运行包分开放

- **仓库文件页**：放源码和构建输入。
- **Releases 附件**：放构建得到的 Windows ZIP、Linux ZIP 与 SHA256SUMS。
- **GitHub 自动提供的 Source code ZIP**：是源码快照，用户仍需安装开发工具后构建。

本整理版没有自动发布工作流；推送代码或打标签不会自动生成服务器服务，也不会自动上传运行包。

## 创建一个 Release

1. 按构建说明生成两个 ZIP 并完成对应平台验收。
2. 在 GitHub 仓库进入 Releases，创建新版本，例如标签 `v0.2.0`，目标分支 main。
3. 标题可填 `予名 v0.2.0`。
4. 上传 `dist/yuming-0.2.0-windows-amd64.zip`、`dist/yuming-0.2.0-linux-amd64.zip` 和 `dist/SHA256SUMS`。
5. 版本说明可写：支持自选部首、名字位置和必含字，两个条件独立可选、可组合或完全不限；兼容旧土字旁请求；Windows 双击 CMD，Linux/宝塔按包内说明部署。验证范围应如实填写。
6. 发布后把 Releases 页面链接补到 README 的获取位置。

版本号来自根目录 VERSION，与 FATE 自身的 backend/VERSION、DB_VERSION 分开管理，不要为发布予名而随意改动上游字库版本。

## 来源与许可

页面页脚和 README 已标明 gushi_namer 与 FATE。上传时保留原许可证和 THIRD_PARTY_NOTICES.md。上游诗词项目当前快照未提供明确许可证，不能因为 FATE 是 MIT 就给整个聚合项目套用 MIT；公开分发涉及的许可范围见第三方说明。

文档统一使用示例域名 yuming.example.com，实际服务器目录、账号、证书和面板登录信息不需要进入公开仓库。
