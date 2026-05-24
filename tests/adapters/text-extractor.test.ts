import { describe, it, expect } from "vitest";
import { extractText } from "@/lib/adapters/text-extractor";

describe("extractText", () => {
  it("extracts txt content", async () => {
    const buf = Buffer.from("hello world");
    const result = await extractText(buf, "test.txt");
    expect(result).toBe("hello world");
  });

  it("extracts md content", async () => {
    const buf = Buffer.from("# Title\n\nbody text");
    const result = await extractText(buf, "note.md");
    expect(result).toBe("# Title\n\nbody text");
  });

  it("throws on unsupported format", async () => {
    const buf = Buffer.from("data");
    await expect(extractText(buf, "file.zip")).rejects.toThrow("不支持的文件格式");
  });
});
