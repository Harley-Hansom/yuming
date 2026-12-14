# 来源、许可证与改造范围

整理日期：2026-12-14。本文用于标明实际来源，不代替上游许可证，也不将第三方内容重新授权。

## FATE

- 项目：<https://github.com/babyname/fate>
- 作者版权声明：`Copyright (c) 2017 godcong`。
- 原许可证：MIT，完整保留在 `backend/LICENSE` 与 `LICENSES/FATE-MIT.txt`。
- 使用范围：Go 后端、字库及汉字数据、排盘、五行五格、评分、原内嵌前端资源。字库种子为导入快照中的 `fate.db.gz`。
- 保留原 `go.mod` / `go.sum` 的依赖信息。传递依赖各自适用其许可证；`backend/resources/static/js/` 中原有的 LICENSE.txt 也保留。
- 导入来源为本次已下载的源码快照，未保留原 Git 历史，不伪造精确提交号。

## 古诗文起名

- 项目：<https://github.com/holynova/gushi_namer>
- 作者：holynova。
- 使用范围：`site/data/` 中七类典籍 JSON、`site/engine.mjs` 中沿用的忌字表，以及从真实原句取字的思路。
- 2026-12-14 核对时，上游 master 为 `ee26e0d3f65f5784f4bf36bb9d2fda6502bce9d9`；本仓库的典籍内容应以数据文件及来源清单中的校验值为准。该提交仅用于记录核对时的上游位置，不冒充本地下载时的提交信息。
- 导入快照未发现 LICENSE，GitHub 仓库元数据的 license 字段为空。未因此推断它属于 MIT、公共领域或其他统一开放许可证。继续公开分发或另行授权这些内容前，应核对上游后续许可或取得作者授权；原始古籍文本和现代整理数据的来源范围也应区分。

## 予名新增部分

聚合前端、可选部首与名字位置规则、必含字硬性检查、后端规则校验、静态目录参数、双平台启停模板、构建脚本和部署文档是在本次工作中新增或改造的内容。通用部首目录由 FATE 原始汉字属性提取，常见写法归组属于本应用的明确配置。没有给整个聚合仓库设置统一许可证；FATE 的 MIT 许可不会自动覆盖其他来源。

最初调研的 `zhangjk1207/chinese-naming-skill` 属于需求参考，本交付实际运行的两部分来源是上面列出的 gushi_namer 与 FATE，不声称完整安装或发布了该 skill。
