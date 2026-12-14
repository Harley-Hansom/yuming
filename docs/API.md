# API 契约

前端与 Go 后端同源部署，接口前缀为 `/api/v1/`。POST 使用 JSON 请求体，GET 参数通过 Query 传入。下面记录现有接口实际契约；分页接口使用上游已有的 `page` + `size`，不为文档整理改动字段。

## 路由

| 方法 | 路径 | 参数 / 用途 |
| --- | --- | --- |
| POST | /api/v1/generate | 姓氏、出生时刻、性别与规则，生成候选 |
| GET | /api/v1/status | task_id，获取任务状态 |
| GET | /api/v1/result | task_id，获取 top_names 等结果 |
| GET | /api/v1/names | task_id、page、size，分页候选 |
| GET | /api/v1/name_detail | task_id、char1、char2，取名字解析 |
| GET | /api/v1/explore | task_id、count，可选 has_poetry、wuxing，探索候选 |
| GET | /api/v1/characters | char，查询字库中的汉字 |
| GET | /api/v1/radicals | 无参数，返回部首目录、别名和各组汉字；由 FATE 字库提取 |

GET `/` 及其他页面路径由静态文件/SPA 回退处理。未知 API 路径也可能返回首页 HTML 和 200，因此不能仅凭状态码判断接口存在。

## 生成示例

```http
POST /api/v1/generate
Content-Type: application/json
```

```json
{
  "surname": "张",
  "born": "2024/06/15 10:30",
  "sex": "boy",
  "require_chars": "安",
  "radical_rules": {
    "radical": "木",
    "at_least_one": true,
    "first": "required",
    "second": "excluded"
  }
}
```

first / second 允许 `any`、`required`、`excluded`，分别为不限、必须带、不能带所选部首。限制作用于名字两字，姓氏不参与。两个位置都 excluded 且 at_least_one 为 true 时请求被拒绝。示例表示第一字为木部，第二字为非木部，名字还必须包含安。

radical 使用 `/api/v1/radicals` 返回的值，支持氵→水、艹→艸、钅→金等明确别名；简繁部首按目录中的同一组判定。阝维持字库原分类，不猜测左右耳旁。

不限制部首时，传 `{"radical":"","at_least_one":false,"first":"any","second":"any"}` 或省略整项。旧字段 earth_radical 仍兼容，未指定 radical 默认按土；新旧字段同时传入返回 400。

可选的 `avoid_chars` / `require_chars` 是 **逗号分隔字符串**，不是 JSON 数组。其他原始字段包括 poetry_mode、xi_yong_method、filter_type，取值以代码和 FATE 上游契约为准，界面没有暴露的内部选择不要自行猜测。

require_chars 最多两个不同汉字，每个都必须出现在名字两字中，位置不限，重复输入按一个条件处理；必含字与避用字重叠、字库未收录、与部首位置无可行组合时返回 400。必含字和部首都在候选评分前校验，不随评分兜底放宽。没有满足完整算法条件的结果时可以返回 total=0，不补字凑数。

生成接口当前同步计算，成功响应示例：

```json
{
  "task_id": "示例任务ID",
  "state": "done",
  "total": 100
}
```

total 仅为结构示例，不代表固定候选数量。随后使用实际 task_id 查询 names/result/detail。

names 返回 names 数组及 page/size/total；每个候选带 char1、char2 等结构，可用 `char1.radical` / `char2.radical` 验证实际部首。explore 的 names 保持数组，取尽时为 `[]`。

错误响应使用实际 HTTP 状态码及 `{"error":"说明"}`，例如规则冲突为 400；不要套用其他 Java 项目的 body.code=200 约定。任务只保存在内存，重启后旧 task_id 不再有效。
