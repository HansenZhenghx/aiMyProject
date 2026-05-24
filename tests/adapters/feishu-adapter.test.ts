import { describe, it, expect, vi } from "vitest";
import { sendFeishuMessage } from "@/lib/adapters/feishu-adapter";

describe("sendFeishuMessage", () => {
  it("posts text payload to webhook", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    await sendFeishuMessage(
      "https://hook.test",
      { title: "周报", summary: "本周进展良好", text: "详细内容…" },
      fetchMock,
    );
    expect(fetchMock).toHaveBeenCalledOnce();
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(init.body as string) as {
      msg_type: string;
      content: { text: string };
    };
    expect(body.msg_type).toBe("text");
    expect(body.content.text).toContain("周报");
  });

  it("splits oversized messages into multiple posts", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    const huge = "x".repeat(5000);
    await sendFeishuMessage(
      "https://hook.test",
      { title: "长文", summary: "摘要", text: huge },
      fetchMock,
    );
    expect(fetchMock.mock.calls.length).toBeGreaterThan(1);
  });
});
