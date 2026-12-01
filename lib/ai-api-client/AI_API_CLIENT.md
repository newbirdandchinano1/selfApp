# ai-api-client（3.D.3）

App → Agent `/api/v1/ai/*`（鉴权 `X-API-Key`；智谱 Key 仅存 Agent）。

与 `lib/api/endpoints/*`（App REST）并列：本目录是 **Agent AI endpoints**，只做 HTTP + DTO，无页面编排、无落库、无 UI 文案。

| 文件 | 职责 |
|------|------|
| `transport.ts` | `agentAiRequest` / health（**私有**，不经公共门面导出内核） |
| `image-util.ts` | `splitImageBase64AndMime` |
| `food.ts` | 饮食 |
| `finance.ts` | 财务（DTO 对齐 `ai-types`） |
| `memo.ts` | 备忘 |
| `review.ts` | 复盘 / weekly-review |
| `recipe.ts` | 菜谱 |
| `wish-board.ts` | 心愿板 |
| `wardrobe.ts` | 衣橱 |
| `tasks.ts` | 任务 |
| `profile.ts` | 我的页 + 道路 |
| `assistant.ts` | 全局助手 |
| `index.ts` | 公共门面 |

## 硬规则

- 业务层（hooks/screens/components/app）只 `import … from '@/lib/ai-api-client'`
- 禁止 `ai-api-client/food` 等深路径（`scripts/check-ai-api-client-layer.mjs`）
- 场景错误形态走 `zhipu-image-parse` 门面；本层抛 `ApiRequestError`
- 共享响应 DTO 优先放 `lib/ai-types.ts`；域内仅留请求辅助 / 尚未下沉的契约类型
