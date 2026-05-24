// src/app/api/projects/[id]/notes/upload/route.ts
import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { NoteService } from "@/lib/domain/note-service";
import { ProjectService } from "@/lib/domain/project-service";
import { SettingsService } from "@/lib/domain/settings-service";
import { ObsidianBridge } from "@/lib/adapters/obsidian-bridge";
import { extractText, isSupportedFile, mimeTypeFromFilename } from "@/lib/adapters/text-extractor";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await ensureDbReady();
  const { id: projectId } = await context.params;

  const formData = await request.formData();
  const file = formData.get("file");

  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "file is required" }, { status: 400 });
  }

  if (!isSupportedFile(file.name)) {
    return NextResponse.json(
      { error: `不支持的文件格式: ${file.name.split(".").pop()}` },
      { status: 400 },
    );
  }

  const db = getDb();
  const project = await new ProjectService(db).getById(projectId);
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }
  if (!project.obsidianFolder) {
    return NextResponse.json({ error: "项目未配置 obsidianFolder" }, { status: 400 });
  }

  const vaultPath = await new SettingsService(db).getObsidianVaultPath();
  if (!vaultPath?.trim()) {
    return NextResponse.json({ error: "请先在设置中配置 Obsidian Vault 路径" }, { status: 400 });
  }

  const bridge = new ObsidianBridge(vaultPath.trim());
  try {
    bridge.assertVaultExists();
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Vault 不可访问" },
      { status: 400 },
    );
  }

  const MAX_BYTES = 20 * 1024 * 1024; // 20 MB
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "文件超过 20 MB 限制" }, { status: 413 });
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // Extract text first — if this fails, no file is written to disk
  let extractedText: string;
  try {
    extractedText = await extractText(buffer, file.name);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "文本提取失败" },
      { status: 400 },
    );
  }

  if (!extractedText.trim()) {
    return NextResponse.json({ error: "文件内容为空，无法提取文本" }, { status: 400 });
  }

  const title = file.name.replace(/\.[^.]+$/, "");
  const mimeType = mimeTypeFromFilename(file.name);

  // Save original file to sources/articles/ only after successful extraction
  const safeFilename = `${Date.now()}-${file.name.replace(/[^\w.一-龥-]/g, "_")}`;
  const articleRelativePath = bridge.saveArticleFile(
    project.obsidianFolder,
    safeFilename,
    buffer,
  );

  try {
    const note = await new NoteService(db).createUploadedNote({
      projectId,
      title,
      extractedText,
      originalFileName: file.name,
      mimeType,
      articleRelativePath,
    });
    return NextResponse.json(note, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "创建笔记失败";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
