# App 域专用 CRUD（3.B.4）

对外入口仍为 `@/lib/api-app-domain`（薄门面）。禁止业务方改 import 到子路径，除非明确消费内部 helper。

## 文件树

```
lib/
  api-app-domain.ts              # 薄门面：export * from ./api-app-domain
  api-app-domain/
    index.ts                     # 公共出口
    util.ts                      # 表集合 / FallbackError / stripSync 等
    crud.ts                      # create/update/delete/get/list 分派
    recipes.ts / memos.ts / health.ts
    finance.ts / wish-board.ts / wardrobe.ts / points.ts
  APP_DOMAIN.md                  # 本文
```

## 域模块

| 模块 | 覆盖表 / 动作 |
|---|---|
| `recipes` | recipe_categories / recipe_items |
| `memos` | memos + `appMemoAiReview` |
| `health` | health_records / weight_logs + `appHealth*` |
| `finance` | finance_transactions |
| `wish-board` | wish_board_items + redeem/list/delete |
| `wardrobe` | wardrobe_* 全家 |
| `points` | `appPoints*`（非表 CRUD） |
| `crud` | switch(table) 委托上述模块 |

新增表/动作：在对应域文件加 handler，再挂到 `crud` 分派与 `APP_DOMAIN_CRUD_TABLES`；**禁止**把逻辑塞回门面文件。
