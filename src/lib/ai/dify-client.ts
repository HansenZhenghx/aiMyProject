import type { AppDatabase } from "@/lib/db/connection";
import { SettingsService } from "@/lib/domain/settings-service";

export type DifyConfig = {
  baseUrl: string;
  keySuggest: string;
  keyChat: string;
  keyMeeting: string;
  keyKnowledge: string;
};

export class DifyApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: string,
  ) {
    super(`Dify API error ${status}: ${body.slice(0, 200)}`);
    Object.setPrototypeOf(this, DifyApiError.prototype);
  }
}

export async function resolveDifyConfig(
  db: AppDatabase,
): Promise<DifyConfig | null> {
  const settings = new SettingsService(db);

  const baseUrl =
    process.env.DIFY_BASE_URL?.trim() ||
    (await settings.getDifyBaseUrl())?.trim() ||
    "";

  if (!baseUrl) return null;

  const keySuggest =
    process.env.DIFY_KEY_SUGGEST?.trim() ||
    (await settings.getDifyKeySuggest())?.trim() ||
    "";
  const keyChat =
    process.env.DIFY_KEY_CHAT?.trim() ||
    (await settings.getDifyKeyChat())?.trim() ||
    "";
  const keyMeeting =
    process.env.DIFY_KEY_MEETING?.trim() ||
    (await settings.getDifyKeyMeeting())?.trim() ||
    "";
  const keyKnowledge =
    process.env.DIFY_KEY_KNOWLEDGE?.trim() ||
    (await settings.getDifyKeyKnowledge())?.trim() ||
    "";

  return { baseUrl, keySuggest, keyChat, keyMeeting, keyKnowledge };
}

export async function runDifyWorkflow(
  baseUrl: string,
  apiKey: string,
  inputs: Record<string, string>,
): Promise<unknown> {
  const response = await fetch(`${baseUrl}/workflows/run`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      inputs,
      response_mode: "blocking",
      user: "pm-app",
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new DifyApiError(response.status, body);
  }

  const data = (await response.json()) as {
    data?: { outputs?: { result?: string } };
  };

  const resultStr = data.data?.outputs?.result;
  if (!resultStr) {
    throw new Error("Dify Workflow 未返回 result 输出变量，请检查 Workflow 配置");
  }

  try {
    return JSON.parse(resultStr);
  } catch {
    throw new Error(`Dify result 不是合法 JSON: ${resultStr.slice(0, 100)}`);
  }
}

export function formatDifyError(error: unknown): string {
  if (error instanceof DifyApiError) {
    if (error.status === 401)
      return "Dify API Key 无效，请检查设置中的 Key 是否正确。";
    if (error.status === 404)
      return "Workflow 不存在，请检查 API Key 是否对应正确的 Dify 应用。";
    if (error.status >= 500)
      return `Dify 服务异常 (${error.status})，请确认 Docker 容器正常运行。`;
  }

  const msg = error instanceof Error ? error.message : String(error);

  if (msg.includes("ECONNREFUSED") || msg.includes("fetch failed")) {
    return "无法连接到 Dify，请确认 Docker 容器正在运行且 Base URL 正确。";
  }
  if (msg.includes("result 输出变量") || msg.includes("JSON") || msg.includes("result 不是合法")) {
    return `Workflow 输出格式异常，请检查 Dify 中 result 变量是否为合法 JSON。\n详情：${msg.slice(0, 180)}`;
  }

  return msg;
}
