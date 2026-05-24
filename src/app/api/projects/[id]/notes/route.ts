import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { NoteService } from "@/lib/domain/note-service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await ensureDbReady();
  const { id: projectId } = await context.params;
  const notes = await new NoteService(getDb()).listByProject(projectId);
  return NextResponse.json(notes);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await ensureDbReady();
  const { id: projectId } = await context.params;
  const body = (await request.json()) as {
    title?: string;
    content?: string;
    pmType?: "meeting_notes" | "spec" | "decision" | "general";
  };

  if (!body.title?.trim() || !body.content?.trim()) {
    return NextResponse.json(
      { error: "title and content are required" },
      { status: 400 },
    );
  }

  try {
    const note = await new NoteService(getDb()).createLinkedNote({
      projectId,
      title: body.title.trim(),
      body: body.content,
      pmType: body.pmType,
    });
    return NextResponse.json(note, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Create failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
