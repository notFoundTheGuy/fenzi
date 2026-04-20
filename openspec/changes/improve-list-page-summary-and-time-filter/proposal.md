## Why

当前明细页在完成搜索和筛选后，缺少“收入-支出”的净结果与顶部总金额汇总，用户无法快速判断“还欠多少/多收多少”。同时时间筛选仅有“本年”无法覆盖多年往来数据，面对上百到上千条记录时可读性与定位效率明显下降。

## What Changes

- 在明细页新增筛选结果汇总区，展示收入总额、支出总额、净额（收入-支出）并明确“欠/余”语义。
- 在明细页时间筛选中新增“按年份”能力，支持选择具体年份，并保留“本月/本年/全部/自定义区间”等现有快捷方式。
- 在用户应用类型、场景、时间任意筛选后，页面顶部实时展示当前结果集总金额信息。
- 优化大数据量展示体验，支持稳定分页加载与结果总数提示，确保 670+ 人、多年份往来场景下可持续浏览与检索。

## Capabilities

### New Capabilities
- `list-page-filter-summary`: 明细页筛选结果汇总与净额展示能力，覆盖搜索与组合筛选场景。
- `list-page-year-filter`: 明细页按年份筛选能力，支持从已有记录中生成年份选项并进行查询。
- `list-page-large-dataset-browsing`: 明细页大数据量分页浏览与结果规模提示能力。

### Modified Capabilities
- 无

## Impact

- 受影响页面：`miniprogram/pages/list/index.js`、`miniprogram/pages/list/index.wxml`、`miniprogram/pages/list/index.wxss`
- 受影响数据服务：`miniprogram/utils/record-service.js`（分页/筛选返回信息扩展）、必要时 `cloudfunctions/recordService/index.js`（年份聚合或列表查询扩展）
- 受影响交互：筛选面板、顶部汇总区、列表分页加载提示与空态
