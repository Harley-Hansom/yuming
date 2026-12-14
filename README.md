# 予名 · 诗有来处，名有所期

把诗词取名与完整 FATE 八字取名放在同一个网页中，支持名字第一、第二字的土字旁限制，提供 Windows 本地运行版和 Linux 在线部署版。

## 功能

- **诗词取名**：从《诗经》《楚辞》、唐诗、宋词、乐府、古诗、辞赋中取两字，保留真实篇名、作者、原句和原文。
- **八字取名**：使用 FATE Go 引擎，展示八字、五行、五格、评分和解析。
- **位置筛选**：名字第一字、第二字分别设置「不限 / 必须带土字旁 / 不能带土字旁」，可额外要求至少一个字带土字旁。
- **收藏**：浏览器本地保存，支持 JSON 导入、导出。
- **统一界面**：适配电脑与手机，页脚保留两个来源项目。

土字旁以字库中的 **“土”部首** 判断，包含基、堂等土字底字；与“五行属土”分开，宇、安不计。第一、第二字均指名字，不包括姓氏。

## 选择使用方式

| 场景 | 获取 / 操作 | 环境要求 |
| --- | --- | --- |
| Windows 电脑使用 | 获取 Windows 发布 ZIP，完整解压，双击 `启动予名.cmd` | Windows x64，无需开发环境 |
| Linux / 宝塔网站 | 获取 Linux 发布 ZIP，按 [宝塔部署说明](docs/宝塔部署.md) 操作 | Linux x86_64，能运行后台进程；域名访问使用 Nginx |
| 修改源码、自己构建 | 按 [构建与发布](docs/构建与发布.md) 操作 | Go 1.26 或更高、Python 3.10 或更高 |

发布包含可执行程序、网站和字库，无需安装 Go SDK、Node.js、Java、PHP、MySQL 或独立数据库服务。源码仓库需要先构建；直接下载 GitHub 自动生成的 Source code ZIP 并不等于拿到运行包。

## 仓库目录

```text
.
├── README.md
├── VERSION                       # 予名产品版本
├── THIRD_PARTY_NOTICES.md          # 来源与第三方许可证说明
├── backend/                      # FATE Go 源码及本次扩展
├── site/                         # 无打包器的 HTML/CSS/JS 前端及典籍
├── data/fate.db.gz               # 可恢复的字库种子
├── deploy/
│   ├── linux/                    # Linux 启动、Nginx、systemd 模板
│   └── windows/                  # Windows CMD / PowerShell 启停模板
├── scripts/                      # 构建、检查及运行包冒烟验收
└── docs/                         # 宝塔、使用、API、构建和 GitHub 上传文档
```

`backend/resources/static/` 是 FATE 保留的内嵌前端，保证上游资源嵌入能够编译；予名发布包实际使用根目录 `site/`，由启动脚本通过 `-static-dir` 加载。

## 从源码构建

在仓库根目录执行：

```bash
python scripts/build.py --target all
```

脚本会准备测试字库、检查文件、运行 Go vet / test，再生成 Windows amd64、Linux amd64 的完整运行目录和 ZIP，保存在 `dist/`，同时输出 `SHA256SUMS`。首次构建需要联网下载 go.mod 中的依赖；前端无需 npm 安装或构建。Windows 如果使用 Python Launcher，可将 `python` 替换为 `py -3`。

目标为 `windows-amd64` 或 `linux-amd64` 时只生成对应包。可通过 `--go` 指定 Go 可执行文件。具体参数、源码启动方式见 [构建与发布](docs/构建与发布.md)。

## 文档

- [使用与名字筛选](docs/使用说明.md)
- [Linux / 宝塔详细部署](docs/宝塔部署.md)
- [构建、验证与发布包](docs/构建与发布.md)
- [API 契约](docs/API.md)
- [本次验证记录](docs/验证记录.md)
- [上传到 GitHub 与 Releases](docs/GitHub发布.md)
- [来源、许可证和修改范围](THIRD_PARTY_NOTICES.md)

## 来源

| 来源项目 | 本项目使用的部分 |
| --- | --- |
| [holynova/gushi_namer](https://github.com/holynova/gushi_namer) | 七类典籍数据、忌字表、从原句取字及收藏使用思路 |
| [babyname/fate](https://github.com/babyname/fate) | Go 排盘与取名引擎、字库、五行五格、评分和解析 |

予名新增聚合界面、名字两字的部首位置规则、规则校验、同源静态网站服务和双平台启动/构建流程。本项目是聚合改造版本，不是两个上游项目的官方发行版。

保留 FATE 的原 MIT 许可证。诗词项目当前快照未提供明确许可证，因此本仓库不将全部内容统一声明为 MIT；具体来源与范围见 [第三方说明](THIRD_PARTY_NOTICES.md)。

评分是原算法的参考结果；实际给孩子定名时，还需自行检查谐音、字义、生僻字和日常书写。当前服务适合个人及小规模使用，尚未做公网并发容量验收。
