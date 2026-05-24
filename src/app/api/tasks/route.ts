import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { TaskService } from "@/lib/domain/task-service";

export async function GET(request: NextRequest) {
  await ensureDbReady();
  const projectId = request.nextUrl.searchParams.get("projectId");
  if (!projectId) {
    return NextResponse.json(
      { error: "projectId is required" },
      { status: 400 },
    );
  }
  const service = new TaskService(getDb());
  const tasks = await service.listByProject(projectId);
  return NextResponse.json(tasks);
}

export async function PATCH(request: NextRequest) {
  await ensureDbReady();
  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }
  const body = (await request.json()) as { status?: string };
  if (!body.status) {
    return NextResponse.json({ error: "status is required" }, { status: 400 });
  }
  const service = new TaskService(getDb());
  const task = await service.updateStatus(id, body.status);
  return NextResponse.json(task);
}
