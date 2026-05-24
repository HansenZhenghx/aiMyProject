import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { NoteService } from "@/lib/domain/note-service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await ensureDbReady();
  const { id } = await context.params;
  const body = (await request.json()) as {
    resolution?: "keep_file" | "keep_system";
    systemBody?: string;
  };

  if (!body.resolution) {
    return NextResponse.json({ error: "resolution is required" }, { status: 400 });
  }

  try {
    const content = await new NoteService(getDb()).resolveConflict(
      id,
      body.resolution,
      body.systemBody,
    );
    return NextResponse.json({ ok: true, content });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Resolve failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
