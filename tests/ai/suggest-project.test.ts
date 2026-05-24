import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createDbConnection } from "@/lib/db/connection";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { SettingsService } from "@/lib/domain/settings-service";
import { suggestProjectDraft } from "@/lib/ai/suggest-project";

describe("suggestProjectDraft", () => {
  let db: ReturnType<typeof createDbConnection>;

  beforeEach(() => {
    db = createDbConnection(":memory:");
    migrate(db, { migrationsFolder: "./drizzle" });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns demo draft when Dify not configured", async () => {
    const draft = await suggestProjectDraft(db, "做一个个人博客网站");
    expect(draft.name).toBeTruthy();
    expect(draft.aiNote).toContain("演示模式");
  });

  it("calls Dify workflow and returns parsed draft when configured", async () => {
    await new SettingsService(db).saveIntegrationSettings({
      difyBaseUrl: "http://localhost/v1",
      difyKeySuggest: "app-test-key",
    });

    const mockDraft = {
      name: "个人博客",
      groupLabel: "个人",
      color: "bg-blue-500",
      goals: [],
      starterTasks: [],
    };

    vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: { outputs: { result: JSON.stringify(mockDraft) } },
        }),
        { status: 200 },
      ),
    );

    const draft = await suggestProjectDraft(db, "做一个个人博客网站");
    expect(draft.name).toBe("个人博客");
    expect(draft.groupLabel).toBe("个人");
  });

  it("throws formatted error when Dify returns 401", async () => {
    await new SettingsService(db).saveIntegrationSettings({
      difyBaseUrl: "http://localhost/v1",
      difyKeySuggest: "app-bad-key",
    });

    vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response("Unauthorized", { status: 401 }),
    );

    await expect(suggestProjectDraft(db, "做项目")).rejects.toThrow(
      "API Key 无效",
    );
  });
});
