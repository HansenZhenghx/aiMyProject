import { NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { NoteService } from "@/lib/domain/note-service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await ensureDbReady();
  const { id: projectId } = await context.params;

  try {
    const result = await new NoteService(getDb()).syncProjectFromVault(projectId);
    const conflicts = await new NoteService(getDb()).detectConflicts(projectId);
    return NextResponse.json({ ...result, conflicts });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Sync failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
