import fs from "fs";
import path from "path";
import matter from "gray-matter";

export type PmNoteType = "meeting_notes" | "spec" | "decision" | "general";

export interface PmFrontmatter {
  pm_id: string;
  pm_note_id: string;
  pm_type: PmNoteType;
  pm_updated: string;
}

export interface ObsidianNoteFile {
  relativePath: string;
  absolutePath: string;
  frontmatter: PmFrontmatter;
  body: string;
  mtimeMs: number;
}

export class ObsidianBridge {
  constructor(private vaultPath: string) {}

  get vaultRoot(): string {
    return path.resolve(this.vaultPath);
  }

  assertVaultExists() {
    if (!fs.existsSync(this.vaultRoot)) {
      throw new Error(`Obsidian Vault 不存在: ${this.vaultRoot}`);
    }
  }

  projectDir(projectFolder: string): string {
    return path.join(this.vaultRoot, projectFolder.replace(/^\//, ""));
  }

  resolveAbsolute(relativePath: string): string {
    return path.join(this.vaultRoot, relativePath);
  }

  toRelative(absolutePath: string): string {
    return path.relative(this.vaultRoot, absolutePath).replace(/\\/g, "/");
  }

  writeNote(input: {
    projectFolder: string;
    relativePath: string;
    frontmatter: PmFrontmatter;
    body: string;
  }): string {
    this.assertVaultExists();
    const absolute = this.resolveAbsolute(input.relativePath);
    fs.mkdirSync(path.dirname(absolute), { recursive: true });
    const file = matter.stringify(input.body, input.frontmatter as object);
    fs.writeFileSync(absolute, file, "utf-8");
    return absolute;
  }

  readNote(relativePath: string): ObsidianNoteFile | null {
    const absolute = this.resolveAbsolute(relativePath);
    if (!fs.existsSync(absolute)) return null;
    const raw = fs.readFileSync(absolute, "utf-8");
    const parsed = matter(raw);
    const fm = parsed.data as Partial<PmFrontmatter>;
    if (!fm.pm_id || !fm.pm_note_id) return null;
    const stat = fs.statSync(absolute);
    return {
      relativePath: relativePath.replace(/\\/g, "/"),
      absolutePath: absolute,
      frontmatter: {
        pm_id: String(fm.pm_id),
        pm_note_id: String(fm.pm_note_id),
        pm_type: (fm.pm_type as PmNoteType) ?? "general",
        pm_updated: String(fm.pm_updated ?? new Date().toISOString()),
      },
      body: parsed.content.trim(),
      mtimeMs: stat.mtimeMs,
    };
  }

  listMarkdownInFolder(projectFolder: string): ObsidianNoteFile[] {
    this.assertVaultExists();
    const dir = this.projectDir(projectFolder);
    if (!fs.existsSync(dir)) return [];

    const results: ObsidianNoteFile[] = [];

    const walk = (current: string) => {
      for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
        const full = path.join(current, entry.name);
        if (entry.isDirectory()) {
          walk(full);
          continue;
        }
        if (!entry.name.endsWith(".md")) continue;
        const rel = this.toRelative(full);
        const note = this.readNote(rel);
        if (note) results.push(note);
      }
    };

    walk(dir);
    return results;
  }

  static detectConflict(
    dbPmUpdated: string | null,
    file: ObsidianNoteFile,
  ): boolean {
    if (!dbPmUpdated) return false;
    const dbTime = Date.parse(dbPmUpdated);
    const fileTime = Date.parse(file.frontmatter.pm_updated);
    if (Number.isNaN(dbTime) || Number.isNaN(fileTime)) {
      return file.mtimeMs > Date.now() - 60_000;
    }
    if (fileTime > dbTime) return true;
    return file.mtimeMs > dbTime + 1000;
  }
}
