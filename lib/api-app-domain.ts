/**
 * App 专用业务接口（/api/app/*），对齐后端菜谱 / 备忘录 / 健康摄入 / 积分文档。
 *
 * 3.B.4 按域拆分：实际实现已迁至 ./api-app-domain/ 目录下的各域模块
 * （util / recipes / memos / health / finance / wish-board / wardrobe / points / crud），
 * 由 ./api-app-domain/index 统一导出。本文件仅保留兼容门面，确保既有
 * `@/lib/api-app-domain` 引用继续可用。
 */

export * from './api-app-domain/index';
