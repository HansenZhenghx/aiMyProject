import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { ObsidianBridge } from "@/lib/adapters/obsidian-bridge";

describe("ObsidianBridge", () => {
  let tmpVault: string;
  let bridge: ObsidianBridge;

  beforeEach(() => {
    tmpVault = fs.mkdtempSync(path.join(os.tmpdir(), "obsidian-vault-"));
    bridge = new ObsidianBridge(tmpVault);
  });

  afterEach(() => {
    fs.rmSync(tmpVault, { recursive: true, force: true });
  });

  it("writes note with frontmatter", () => {
    bridge.writeNote({
      projectFolder: "Projects/Demo",
      relativePath: "Projects/Demo/note-1.md",
      frontmatter: {
        pm_id: "p1",
        pm_note_id: "note-1",
        pm_type: "meeting_notes",
        pm_updated: "2026-05-24T10:00:00.000Z",
      },
      body: "## 讨论\n内容",
    });

    const raw = fs.readFileSync(
      path.join(tmpVault, "Projects/Demo/note-1.md"),
      "utf8",
    );
    expect(raw).toContain("pm_id: p1");
    expect(raw).toContain("## 讨论");
  });

  it("reads note from vault", () => {
    bridge.writeNote({
      projectFolder: "Projects/Demo",
      relativePath: "Projects/Demo/read.md",
      frontmatter: {
        pm_id: "proj-a",
        pm_note_id: "n1",
        pm_type: "general",
        pm_updated: "2026-05-24T12:00:00.000Z",
      },
      body: "hello",
    });

    const note = bridge.readNote("Projects/Demo/read.md");
    expect(note?.body).toBe("hello");
    expect(note?.frontmatter.pm_id).toBe("proj-a");
  });
});
