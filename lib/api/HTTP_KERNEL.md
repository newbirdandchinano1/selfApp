# 3.A.1 HTTP 传输内核边界

配合 `http.ts` / `http-errors.ts` / `http-auth.ts`。超时与退避实现在 `lib/cloud-fetch-retry.ts`（本目录不重复）。  
目录总览与方向点检见 `lib/TRANSPORT_KERNEL.md`（3.A.5）。

## 模块分工

| 文件 | 负责 | 不负责 |
|---|---|---|
| `http-errors.ts` | `ApiRequestError` / `ApiUnauthorizedError`、信封解析、成功判定、文案/可重试/409 冲突辅助 | fetch、鉴权、队列 |
| `http-auth.ts` | `apiLogin` / `ensureApiLoggedIn`、登录 inflight 去重 | CRUD、业务 endpoint |
| `http.ts` | `apiRequest`、路径规范化、Bearer/`X-Device-Id`、写蒙层、队列入队、`prepareRowBodyForApi` | 页面 dirty / wrapLoad、repository |
| `cloud-fetch-retry.ts` | 单次超时、指数退避、429/503 `Retry-After` | 信封业务码 |

兼容出口仍经 `@/lib/api-client` 再导出；**新代码优先** `@/lib/api/http` 或 `endpoints/*`。

## 鉴权

1. 默认 `ensureApiLoggedIn` → 已有 token 直接用，否则 `apiLogin`。
2. 请求头：`Authorization: Bearer <token>`；可选 `X-Device-Id`。
3. HTTP **401** → 清 token → 抛 `ApiUnauthorizedError`；`apiRequest` 默认 `retryOnUnauthorized` 再登一次后重试。
4. `skipAuth: true` 跳过登录（少见公开接口）。
5. 已在 `apiRequest` 队列内时登录必须 `skipQueue: true`，否则写队列重入死锁。

## 超时 / 重试（拦截器等价物）

本层**没有** axios 式 interceptor 注册表；行为内嵌在 `apiRequest` + `fetchWithTimeoutAndRetry`：

| 点 | 行为 |
|---|---|
| 默认单次超时 | 15s（`cloud-fetch-retry`）；登录 8s×2；bootstrap / page 等由调用方 `perAttemptTimeoutMs` 覆盖 |
| 默认可重试次数 | 4；可重试 HTTP：408/425/429/5xx（含 503） |
| 429 / 503 | 尊重 `Retry-After`（秒）；瞬时繁忙尽量不刷业务失败蒙层 |
| Abort | 外层 `signal` 或超时 abort → `AbortError`，上层 `isPageApiAbortError` 抑制报错 |
| 写请求蒙层 | 非 GET 且未 `skipGlobalLoading` → `withApiWriteLoading`；后台推送可用 `withSuppressedApiWriteOverlay` |
| 队列 | 默认入 `api-request-queue`；附属通道可 `skipQueue` |

禁止在业务 Hook / screen 里再包一层「自研超时 + 自研 401 重登」。

## 错误码约定

| 条件 | 结果 |
|---|---|
| HTTP 200 且 `body.code === 0` | 成功，返回 `data` |
| HTTP 401 | `ApiUnauthorizedError` |
| HTTP 413 / entity too large | `ApiRequestError`（通常不可当普通重试） |
| 无信封 | `ApiRequestError`，`apiCode=-1`，5xx 可重试 |
| HTTP 429/500/502/503 且业务码非 0 | `ApiRequestError.retryable=true`，可带 `retryAfterSec` |
| POST 409 唯一冲突 | `isDuplicateRecordApiError` → upsert 改 PUT，不弹全局错误 |

**优先 `apiCode`（`ApiErrorCode` / CONTRACT §2.1）做机器分支**；中文 `message` 正则仅作旧后端回退，禁止新增。镜像常量：`lib/api/api-error-codes.ts`。

用户可见文案统一走 `formatApiErrorMessage` → `toUserMessage`，勿在 endpoint 里硬编码另一套。

## 调用方向

```
endpoints/* / page-api / sync
        ↓
   api/http（本内核）
        ↓
 cloud-fetch-retry · api-config · api-request-queue · api-loading-tracker
```

禁止：`http*` import `hooks/` / `screens/` / `components/` / `*-page-api` 业务编排。

## 列表响应（新接口）

**新增**业务列表接口的成功 `data` 遵循后端 [`API_CONTRACT.md`](../../../self_app_back/API_CONTRACT.md) **§1.1**：`{ items, nextCursor?, total? }`；禁止无登记的新顶层裸数组。旧聚合口不在本层强行改形。
