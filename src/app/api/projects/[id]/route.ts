import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { ProjectService } from "@/lib/domain/project-service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await ensureDbReady();
  const { id } = await context.params;
  const body = (await request.json()) as { action?: string };

  if (body.action !== "archive" && body.action !== "restore") {
    return NextResponse.json({ error: "action must be archive or restore" }, { status: 400 });
  }

  const svc = new ProjectService(getDb());
  const project = await svc.getById(id);
  if (!project) {
    return NextResponse.json({ error: "project not found" }, { status: 404 });
  }

  if (body.action === "archive") {
    await svc.archive(id);
  } else {
    await svc.restore(id);
  }

  return NextResponse.json({ ok: true });
}
