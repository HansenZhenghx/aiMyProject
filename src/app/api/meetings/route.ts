import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { MeetingService } from "@/lib/domain/meeting-service";

export async function GET(request: NextRequest) {
  await ensureDbReady();
  const projectId = request.nextUrl.searchParams.get("projectId");
  if (!projectId) {
    return NextResponse.json(
      { error: "projectId is required" },
      { status: 400 },
    );
  }
  const meetings = await new MeetingService(getDb()).listByProject(projectId);
  return NextResponse.json(meetings);
}

export async function POST(request: NextRequest) {
  await ensureDbReady();
  const body = (await request.json()) as {
    projectId?: string;
    title?: string;
    heldAt?: string;
    rawNotesMarkdown?: string;
  };

  if (!body.projectId || !body.title?.trim()) {
    return NextResponse.json(
      { error: "projectId and title are required" },
      { status: 400 },
    );
  }

  const meeting = await new MeetingService(getDb()).create({
    projectId: body.projectId,
    title: body.title.trim(),
    heldAt: body.heldAt,
    rawNotesMarkdown: body.rawNotesMarkdown,
  });

  return NextResponse.json(meeting, { status: 201 });
}
