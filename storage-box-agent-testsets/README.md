# 收纳箱 Agent 工具测试集

每个工具 50 条自然语言用例，用于路由/参数评测（期望 `expect_tool` + `expect_args`）。

| 工具 | 文件 |
|---|---|
| `storage_box.list_categories` | `storage_box_list_categories_50.json` |
| `storage_box.get_category` | `storage_box_get_category_50.json` |
| `storage_box.list_items` | `storage_box_list_items_50.json` |
| `storage_box.get_item` | `storage_box_get_item_50.json` |
| `storage_box.find_items` | `storage_box_find_items_50.json` |
| `storage_box.draft_category_create` | `storage_box_draft_category_create_50.json` |
| `storage_box.draft_category_update` | `storage_box_draft_category_update_50.json` |
| `storage_box.draft_category_delete` | `storage_box_draft_category_delete_50.json` |
| `storage_box.draft_item_create` | `storage_box_draft_item_create_50.json` |
| `storage_box.draft_item_update` | `storage_box_draft_item_update_50.json` |
| `storage_box.draft_item_delete` | `storage_box_draft_item_delete_50.json` |

合计 **550** 条。

对应实现：`selfAPP_AIAgent/app/tools/storage_box*.py`。  
写操作均应出确认卡（`commit_catalog_write`），禁止静默写库。

## 评测口径（必读）

当前 550 条在**空库 / 未注入 fixture** 下跑时，会把两类能力混在一起打分：

1. **路由准确率**（是否点到 `expect_tool`、参数槽是否对）
2. **端到端任务成功**（是否真找到目标、字段是否抽全）

空库下测 update/delete，很容易把「先查后拒 / 改走 create」判成 Fail，同时掩盖真实业务路由能力。

### 建议拆两套跑法

| 套件 | 数据前提 | 测什么 | 断言重点 |
|---|---|---|---|
| **Route 集（可空库）** | 无预置数据也可 | 工具选择与参数抽取 | `route_ok` + `args_ok`；写操作须出现对应 `draft_*`；允许 `target_unresolved` 仍出确认卡 |
| **Fixture 集（有数据）** | 预置分类/器物（日用百货、充电头、护照…） | 字段抽取、分类统计、改名/删除目标定位 | `third_ok` / 确认卡草稿含真实 id；读类可校验返回字段 |

Agent 侧约定（空库）：

- update/delete **必须当轮调用**对应 `draft_*`，禁止「查空 → 口头拒出卡」
- 工具在解析不到 id 时仍可返回 `ok=true` + 确认卡，并带 `target_unresolved`（卡上可编辑 id）
- 读工具分流：`get_item`（详情）≠ `find_items`（在哪）≠ `list_items`（列表）≠ `get_category`（单分类）

### 计分建议

- **路由分**：`expect_tool ∈ got_tools`（允许合理多步，但主工具须命中）
- **参数分**：关键槽位（`category_name` / `item_name` / `new_name` / `location` / `query`）对齐即可，勿过度要求 id
- **出卡分（写操作）**：`needs_confirm` 确认卡存在即得分；空库下不要因「目标不存在」扣路由分
- **E2E 分**：仅 Fixture 集统计；空库集单独报「缺省/防编造」通过率

### 怎么跑

在 `selfAPP_AIAgent/`：

```bash
# 空库 Route（默认；会剔除 open_module / describe_image 抢跑）
python scripts/eval_storage_box_testset.py --concurrency 3

# 有数 Fixture E2E（预置日用百货/数码配件/充电头/护照…）
python scripts/eval_storage_box_testset.py --fixture fixtures/bootstrap_sample.json --concurrency 3

# 只跑某工具
python scripts/eval_storage_box_testset.py --tool storage_box.get_category --fixture fixtures/bootstrap_sample.json
```

Fixture 文件：`fixtures/bootstrap_sample.json`（经 `brief_context.storage_box` 注入）。
