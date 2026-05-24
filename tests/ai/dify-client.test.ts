import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createDbConnection } from "@/lib/db/connection";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { SettingsService } from "@/lib/domain/settings-service";
import {
  resolveDifyConfig,
  runDifyWorkflow,
  DifyApiError,
  formatDifyError,
} from "@/lib/ai/dify-client";

describe("resolveDifyConfig", () => {
  let db: ReturnType<typeof createDbConnection>;

  beforeEach(() => {
    vi.stubEnv("DIFY_BASE_URL", "");
    vi.stubEnv("DIFY_KEY_SUGGEST", "");
    vi.stubEnv("DIFY_KEY_CHAT", "");
    vi.stubEnv("DIFY_KEY_MEETING", "");
    db = createDbConnection(":memory:");
    migrate(db, { migrationsFolder: "./drizzle" });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns null when baseUrl is not configured", async () => {
    const config = await resolveDifyConfig(db);
    expect(config).toBeNull();
  });

  it("reads baseUrl from db settings", async () => {
    await new SettingsService(db).saveIntegrationSettings({
      difyBaseUrl: "http://localhost/v1",
    });
    const config = await resolveDifyConfig(db);
    expect(config?.baseUrl).toBe("http://localhost/v1");
  });

  it("env DIFY_BASE_URL overrides db", async () => {
    vi.stubEnv("DIFY_BASE_URL", "http://env-host/v1");
    await new SettingsService(db).saveIntegrationSettings({
      difyBaseUrl: "http://db-host/v1",
    });
    const config = await resolveDifyConfig(db);
    expect(config?.baseUrl).toBe("http://env-host/v1");
  });

  it("returns empty strings for unconfigured workflow keys", async () => {
    await new SettingsService(db).saveIntegrationSettings({
      difyBaseUrl: "http://localhost/v1",
    });
    const config = await resolveDifyConfig(db);
    expect(config?.keyChat).toBe("");
    expect(config?.keySuggest).toBe("");
    expect(config?.keyMeeting).toBe("");
  });
});

describe("runDifyWorkflow", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns parsed JSON from outputs.result", async () => {
    vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: { outputs: { result: '{"reply":"ok","proposals":[]}' } },
        }),
        { status: 200 },
      ),
    );
    const result = await runDifyWorkflow("http://localhost/v1", "app-test", {
      message: "hello",
    });
    expect(result).toEqual({ reply: "ok", proposals: [] });
  });

  it("throws DifyApiError on 401", async () => {
    vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response("Unauthorized", { status: 401 }),
    );
    await expect(
      runDifyWorkflow("http://localhost/v1", "bad-key", {}),
    ).rejects.toBeInstanceOf(DifyApiError);
  });

  it("throws DifyApiError on 500", async () => {
    vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response("Internal Server Error", { status: 500 }),
    );
    await expect(
      runDifyWorkflow("http://localhost/v1", "app-test", {}),
    ).rejects.toBeInstanceOf(DifyApiError);
  });

  it("throws when outputs.result is missing", async () => {
    vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({ data: { outputs: {} } }),
        { status: 200 },
      ),
    );
    await expect(
      runDifyWorkflow("http://localhost/v1", "app-test", {}),
    ).rejects.toThrow("result");
  });

  it("throws on invalid JSON in result", async () => {
    vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({ data: { outputs: { result: "not-json" } } }),
        { status: 200 },
      ),
    );
    await expect(
      runDifyWorkflow("http://localhost/v1", "app-test", {}),
    ).rejects.toThrow();
  });
});

describe("formatDifyError", () => {
  it("formats 401 with key invalid message", () => {
    expect(formatDifyError(new DifyApiError(401, "Unauthorized"))).toContain("API Key 无效");
  });

  it("formats 404 with workflow not found message", () => {
    expect(formatDifyError(new DifyApiError(404, "Not found"))).toContain("Workflow 不存在");
  });

  it("formats 5xx with service error message", () => {
    expect(formatDifyError(new DifyApiError(500, "error"))).toContain("Dify 服务异常");
  });

  it("formats connection error", () => {
    expect(formatDifyError(new Error("fetch failed ECONNREFUSED"))).toContain("无法连接");
  });
});
