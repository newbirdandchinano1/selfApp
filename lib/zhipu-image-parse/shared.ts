/** 共享：错误映射 / 连通性探测 / 极小测试图（3.D.2）。 */
import { ApiRequestError } from '@/lib/api-client';
import * as aiApi from '@/lib/ai-api-client';

export const TINY_TEST_JPEG_BASE64 =
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCwAA8A/9k=';

export type ZhipuConnectivityProbeResult = {
  httpStatus: number;
  httpOk: boolean;
  bodySnippet: string;
};

/** 探测 Agent → 智谱链路（GET /api/v1/ai/health） */
export async function probeZhipuTextConnectivity(): Promise<ZhipuConnectivityProbeResult> {
  try {
    const data = await aiApi.aiGetHealth();
    return {
      httpStatus: 200,
      httpOk: true,
      bodySnippet: JSON.stringify(data, null, 2),
    };
  } catch (e) {
    const httpStatus = e instanceof ApiRequestError ? e.httpStatus : 0;
    const bodySnippet = e instanceof Error ? e.message : String(e);
    return { httpStatus, httpOk: false, bodySnippet };
  }
}

export function mapApiError(e: unknown): { error: string; httpStatus?: number; details?: unknown } {
  if (e instanceof ApiRequestError) {
    return { error: e.message, httpStatus: e.httpStatus };
  }
  return { error: e instanceof Error ? e.message : String(e) };
}
