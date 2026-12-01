# zhipu-image-parse（3.D.2）

按解析管线/域拆分；请求统一走 Agent `/api/v1/ai/*`。

| 文件 | 职责 |
|------|------|
| `types.ts` | ai-types 再导出 |
| `shared.ts` | mapApiError / 连通性 / TINY_TEST_JPEG |
| `food.ts` | 饮食摄入、营养、周洞察、下一餐… |
| `finance.ts` | 记账解析、预算、现金流、异常… |
| `memo-review.ts` | 备忘录 + 复盘 AI |
| `recipe-wardrobe.ts` | 菜谱 + 衣橱 |
| `tasks.ts` | 任务解析 / 拆解 / 今日建议… |
| `profile.ts` | 我的页 / 道路 AI |
| `index.ts` | 公共门面 |

## 硬规则

- 业务层（hooks/screens/components）只 `import … from '@/lib/zhipu-image-parse'`
- 禁止 `zhipu-image-parse/food` 等深路径（脚本可扫）
