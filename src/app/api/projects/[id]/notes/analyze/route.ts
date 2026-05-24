import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { NoteService } from "@/lib/domain/note-service";
import { SettingsService } from "@/lib/domain/settings-service";
import { ObsidianBridge } from "@/lib/adapters/obsidian-bridge";
import { analyzeNotes } from "@/lib/ai/orchestrator";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await ensureDbReady();
  const { id: projectId } = await context.params;

  const db = getDb();
  const noteService = new NoteService(db);
  const pending = await noteService.listPendingAnalysis(projectId);

  if (pending.length === 0) {
    return NextResponse.json({ message: "暂无待分析笔记", count: 0 });
  }

  const vaultPath = await new SettingsService(db).getObsidianVaultPath();
  if (!vaultPath?.trim()) {
    return NextResponse.json({ error: "未配置 Vault 路径" }, { status: 400 });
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

  // Read note bodies from Obsidian
  const noteContents = pending
    .filter((n) => n.obsidianRelativePath)
    .map((n) => {
      const file = bridge.readNote(n.obsidianRelativePath!);
      return { noteId: n.id, title: n.title, text: file?.body ?? "" };
    })
    .filter((n) => n.text.trim());

  if (noteContents.length === 0) {
    return NextResponse.json({ error: "无法读取笔记内容" }, { status: 400 });
  }

  try {
    const result = await analyzeNotes(db, projectId, noteContents);

    if (!result) {
      return NextResponse.json(
        { error: "未配置 AI 整理 Workflow Key，请前往设置配置" },
        { status: 400 },
      );
    }

    // Mark only the notes that were actually analyzed (had a path and non-empty body)
    const analyzedIds = new Set(noteContents.map((n) => n.noteId));
    await Promise.all(
      pending
        .filter((n) => analyzedIds.has(n.id))
        .map((n) => noteService.markAnalyzed(n.id)),
    );

    return NextResponse.json({
      batchId: result.batchId,
      itemCount: result.itemCount,
      notesAnalyzed: noteContents.length,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "AI 分析失败";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
