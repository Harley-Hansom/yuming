# 字库种子

`fate.db.gz` 来自本次导入的 babyname/fate 字库快照，包含 SQLite 数据库。它与已验证发布版的 character 表内容一致，共 30,060 条记录。

`scripts/build.py` 会解压种子、校验 SQLite 完整性和记录数，生成发布包内的 `server/fate`，并准备后端测试使用的临时数据库。运行时不需要额外启动数据库服务。

请勿把服务运行时的 `fate-wal`、`fate-shm` 提交到仓库，也不要把浏览器导出的个人收藏当成字库提交。第三方来源见根目录的 `THIRD_PARTY_NOTICES.md`。
