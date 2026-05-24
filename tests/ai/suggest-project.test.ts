import { describe, it, expect } from "vitest";
import { suggestProjectDraft } from "@/lib/ai/suggest-project";

describe("suggestProjectDraft (demo)", () => {
  it("returns draft from brief without API key", async () => {
    const prev = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = "";
    try {
      const draft = await suggestProjectDraft(
        "个人学习计划：三个月通过 CKA 认证考试",
      );
      expect(draft.name.length).toBeGreaterThan(0);
      expect(draft.groupLabel).toBe("个人");
      expect(draft.goals?.length).toBeGreaterThan(0);
      expect(draft.starterTasks?.length).toBeGreaterThan(0);
    } finally {
      process.env.OPENAI_API_KEY = prev;
    }
  });
});
