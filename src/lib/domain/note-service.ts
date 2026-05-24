import { eq } from "drizzle-orm";
import type { AppDatabase } from "@/lib/db/connection";
import * as schema from "@/lib/db/schema";
import {
  ObsidianBridge,
  type ObsidianNoteFile,
  type PmNoteType,
} from "@/lib/adapters/obsidian-bridge";
import { SettingsService } from "@/lib/domain/settings-service";
import { ProjectService } from "@/lib/domain/project-service";
import { newId } from "@/lib/utils/id";

export type NoteConflict = {
  noteId: string;
  title: string;
  relativePath: string;
  dbBodyPreview: string;
  fileBodyPreview: string;
  dbPmUpdated: string | null;
  filePmUpdated: string;
};

export class NoteService {
  constructor(private db: AppDatabase) {}

  private async getBridge(): Promise<ObsidianBridge | null> {
    const vault = await new SettingsService(this.db).getObsidianVaultPath();
    if (!vault?.trim()) return null;
    return new ObsidianBridge(vault.trim());
  }

  async listByProject(projectId: string) {
    return this.db
      .select()
      .from(schema.notes)
      .where(eq(schema.notes.projectId, projectId));
  }

  async getById(id: string) {
    const [row] = await this.db
      .select()
      .from(schema.notes)
      .where(eq(schema.notes.id, id));
    return row;
  }

  private buildRelativePath(projectFolder: string, noteId: string, title: string) {
    const slug = title
      .trim()
      .slice(0, 40)
      .replace(/[^\w\u4e00-\u9fa5-]+/g, "-")
      .replace(/-+/g, "-");
    const base = projectFolder.replace(/\/$/, "");
    return `${base}/sources/${slug || "note"}-${noteId.slice(0, 8)}.md`;
  }

  async createLinkedNote(input: {
    projectId: string;
    title: string;
    body: string;
    pmType?: PmNoteType;
    authority?: "obsidian_authoritative" | "system_authoritative";
  }) {
    const project = await new ProjectService(this.db).getById(input.projectId);
    if (!project) throw new Error("Project not found");
    if (!project.obsidianFolder) {
      throw new Error("项目未配置 obsidianFolder");
    }

    const bridge = await this.getBridge();
    if (!bridge) throw new Error("请先在设置中配置 Obsidian Vault 路径");

    const id = newId();
    const now = new Date().toISOString();
    const relativePath = this.buildRelativePath(
      project.obsidianFolder,
      id,
      input.title,
    );

    bridge.writeNote({
      projectFolder: project.obsidianFolder,
      relativePath,
      frontmatter: {
        pm_id: input.projectId,
        pm_note_id: id,
        pm_type: input.pmType ?? "general",
        pm_updated: now,
      },
      body: input.body,
    });

    await this.db.insert(schema.notes).values({
      id,
      projectId: input.projectId,
      title: input.title,
      syncMode: "linked",
      authority: input.authority ?? "obsidian_authoritative",
      obsidianRelativePath: relativePath,
      pmUpdated: now,
      createdAt: new Date(),
      sourceType: "manual",
      analysisStatus: "pending",
    });

    return this.getById(id);
  }

  async readBody(noteId: string): Promise<string> {
    const note = await this.getById(noteId);
    if (!note?.obsidianRelativePath) return "";

    const bridge = await this.getBridge();
    if (!bridge) return "";

    const file = bridge.readNote(note.obsidianRelativePath);
    return file?.body ?? "";
  }

  async syncProjectFromVault(projectId: string) {
    const project = await new ProjectService(this.db).getById(projectId);
    if (!project?.obsidianFolder) {
      throw new Error("项目未配置 Obsidian 文件夹");
    }

    const bridge = await this.getBridge();
    if (!bridge) throw new Error("未配置 Vault");

    const files = bridge.listMarkdownInFolder(project.obsidianFolder);
    const existing = await this.listByProject(projectId);
    const byPath = new Map(
      existing
        .filter((n) => n.obsidianRelativePath)
        .map((n) => [n.obsidianRelativePath!, n]),
    );

    let imported = 0;
    let updated = 0;

    for (const file of files) {
      if (file.frontmatter.pm_id !== projectId) continue;

      const title =
        file.body.split("\n").find((l) => l.startsWith("# "))?.slice(2) ??
        pathBasename(file.relativePath);

      const prev = byPath.get(file.relativePath);
      if (!prev) {
        const idTaken = existing.some((n) => n.id === file.frontmatter.pm_note_id);
        const noteId = idTaken ? newId() : file.frontmatter.pm_note_id;
        await this.db.insert(schema.notes).values({
          id: noteId,
          projectId,
          title,
          syncMode: "linked",
          authority: "obsidian_authoritative",
          obsidianRelativePath: file.relativePath,
          pmUpdated: file.frontmatter.pm_updated,
          createdAt: new Date(),
          sourceType: "manual",
          analysisStatus: "done",
        });
        imported++;
      } else {
        await this.db
          .update(schema.notes)
          .set({
            title,
            pmUpdated: file.frontmatter.pm_updated,
          })
          .where(eq(schema.notes.id, prev.id));
        updated++;
      }
    }

    return { imported, updated, scanned: files.length };
  }

  async createUploadedNote(input: {
    projectId: string;
    title: string;
    extractedText: string;
    originalFileName: string;
    mimeType: string;
    articleRelativePath: string;
  }) {
    const project = await new ProjectService(this.db).getById(input.projectId);
    if (!project) throw new Error("Project not found");
    if (!project.obsidianFolder) throw new Error("项目未配置 obsidianFolder");

    const bridge = await this.getBridge();
    if (!bridge) throw new Error("请先在设置中配置 Obsidian Vault 路径");

    const id = newId();
    const now = new Date().toISOString();
    const relativePath = this.buildRelativePath(
      project.obsidianFolder,
      id,
      input.title,
    );

    bridge.writeNote({
      projectFolder: project.obsidianFolder,
      relativePath,
      frontmatter: {
        pm_id: input.projectId,
        pm_note_id: id,
        pm_type: "general",
        pm_updated: now,
        pm_source_file: input.articleRelativePath,
        pm_analysis_status: "pending",
      } as Parameters<typeof bridge.writeNote>[0]["frontmatter"] & { pm_source_file: string; pm_analysis_status: string },
      body: `# ${input.title}\n\n${input.extractedText}`,
    });

    await this.db.insert(schema.notes).values({
      id,
      projectId: input.projectId,
      title: input.title,
      syncMode: "linked",
      authority: "obsidian_authoritative",
      obsidianRelativePath: relativePath,
      pmUpdated: now,
      createdAt: new Date(),
      sourceType: "upload",
      originalFileName: input.originalFileName,
      mimeType: input.mimeType,
      analysisStatus: "pending",
      obsidianArticlePath: input.articleRelativePath,
    });

    return this.getById(id);
  }

  async markAnalyzed(noteId: string) {
    await this.db
      .update(schema.notes)
      .set({ analysisStatus: "done" })
      .where(eq(schema.notes.id, noteId));
  }

  async listPendingAnalysis(projectId: string) {
    const all = await this.listByProject(projectId);
    return all.filter((n) => n.analysisStatus === "pending");
  }

  async detectConflicts(projectId: string): Promise<NoteConflict[]> {
    const bridge = await this.getBridge();
    if (!bridge) return [];

    const notes = await this.listByProject(projectId);
    const conflicts: NoteConflict[] = [];

    for (const note of notes) {
      if (note.syncMode !== "linked" || !note.obsidianRelativePath) continue;
      const file = bridge.readNote(note.obsidianRelativePath);
      if (!file) continue;
      if (!ObsidianBridge.detectConflict(note.pmUpdated, file)) continue;

      conflicts.push({
        noteId: note.id,
        title: note.title,
        relativePath: note.obsidianRelativePath,
        dbBodyPreview: (await this.readBody(note.id)).slice(0, 200),
        fileBodyPreview: file.body.slice(0, 200),
        dbPmUpdated: note.pmUpdated,
        filePmUpdated: file.frontmatter.pm_updated,
      });
    }

    return conflicts;
  }

  async resolveConflict(
    noteId: string,
    resolution: "keep_file" | "keep_system",
    systemBody?: string,
  ) {
    const note = await this.getById(noteId);
    if (!note?.obsidianRelativePath) throw new Error("Note not found");

    const bridge = await this.getBridge();
    if (!bridge) throw new Error("未配置 Vault");

    const project = await new ProjectService(this.db).getById(note.projectId);
    if (!project?.obsidianFolder) throw new Error("Project folder missing");

    const now = new Date().toISOString();

    if (resolution === "keep_file") {
      const file = bridge.readNote(note.obsidianRelativePath);
      if (!file) throw new Error("文件不存在");
      await this.db
        .update(schema.notes)
        .set({ pmUpdated: file.frontmatter.pm_updated, authority: "obsidian_authoritative" })
        .where(eq(schema.notes.id, noteId));
      return file.body;
    }

    const body = systemBody ?? (await this.readBody(noteId));
    bridge.writeNote({
      projectFolder: project.obsidianFolder,
      relativePath: note.obsidianRelativePath,
      frontmatter: {
        pm_id: note.projectId,
        pm_note_id: note.id,
        pm_type: "general",
        pm_updated: now,
      },
      body,
    });
    await this.db
      .update(schema.notes)
      .set({ pmUpdated: now, authority: "system_authoritative" })
      .where(eq(schema.notes.id, noteId));
    return body;
  }
}

function pathBasename(relativePath: string): string {
  const name = relativePath.split("/").pop() ?? relativePath;
  return name.replace(/\.md$/i, "");
}
