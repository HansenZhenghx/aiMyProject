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
    const resolved = path.join(this.vaultRoot, projectFolder.replace(/^\//, ""));
    // Guard against path traversal escaping the vault root
    if (!resolved.startsWith(this.vaultRoot + path.sep) && resolved !== this.vaultRoot) {
      throw new Error(`projectFolder '${projectFolder}' escapes vault root`);
    }
    return resolved;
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
    if (!fm.pm_note_id) return null;
    // backward compat: pm_id may be absent in newer format notes
    const stat = fs.statSync(absolute);
    return {
      relativePath: relativePath.replace(/\\/g, "/"),
      absolutePath: absolute,
      frontmatter: {
        pm_id: String(fm.pm_id ?? ""),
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

  sourcesDir(projectFolder: string): string {
    return path.join(this.projectDir(projectFolder), "sources");
  }

  articlesDir(projectFolder: string): string {
    return path.join(this.projectDir(projectFolder), "sources", "articles");
  }

  knowledgeDir(projectFolder: string): string {
    return path.join(this.projectDir(projectFolder), "knowledge");
  }

  ensureArticlesDir(projectFolder: string): void {
    fs.mkdirSync(this.articlesDir(projectFolder), { recursive: true });
  }

  ensureKnowledgeDir(projectFolder: string): void {
    fs.mkdirSync(this.knowledgeDir(projectFolder), { recursive: true });
  }

  saveArticleFile(projectFolder: string, filename: string, buffer: Buffer): string {
    this.assertVaultExists();
    this.ensureArticlesDir(projectFolder);
    const dest = path.join(this.articlesDir(projectFolder), filename);
    fs.writeFileSync(dest, buffer);
    return this.toRelative(dest);
  }

  writeKnowledgeEntry(input: {
    projectFolder: string;
    knowledgeId: string;
    slug: string;
    frontmatter: {
      pm_knowledge_id: string;
      pm_project_id: string;
      pm_source_note_id: string | null;
      pm_type: string;
      tags: string[];
      pm_created: string;
    };
    body: string;
  }): string {
    this.assertVaultExists();
    this.ensureKnowledgeDir(input.projectFolder);
    const filename = `${input.slug}-${input.knowledgeId.slice(0, 8)}.md`;
    const relativePath = this.toRelative(
      path.join(this.knowledgeDir(input.projectFolder), filename)
    );
    const absolute = this.resolveAbsolute(relativePath);
    const file = matter.stringify(input.body, input.frontmatter as object);
    fs.writeFileSync(absolute, file, "utf-8");
    return relativePath;
  }

  listMarkdownInKnowledge(projectFolder: string): Array<{ relativePath: string; title: string; frontmatter: Record<string, unknown>; body: string }> {
    this.assertVaultExists();
    const dir = this.knowledgeDir(projectFolder);
    if (!fs.existsSync(dir)) return [];
    const results: Array<{ relativePath: string; title: string; frontmatter: Record<string, unknown>; body: string }> = [];
    // shallow scan only — subdirectories are not traversed
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.name.endsWith(".md")) continue;
      const full = path.join(dir, entry.name);
      const raw = fs.readFileSync(full, "utf-8");
      const parsed = matter(raw);
      const title =
        parsed.content.split("\n").find((l) => l.startsWith("# "))?.slice(2) ??
        entry.name.replace(/\.md$/, "");
      results.push({
        relativePath: this.toRelative(full),
        title,
        frontmatter: parsed.data as Record<string, unknown>,
        body: parsed.content.trim(),
      });
    }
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
