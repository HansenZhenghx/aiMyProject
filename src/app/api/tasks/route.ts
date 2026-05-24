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
  const body = (await request.json()) as {
    status?: string;
    title?: string;
    dueDate?: string | null;
    priority?: string;
    description?: string | null;
    assignee?: string | null;
  };
  const service = new TaskService(getDb());
  const task = await service.update(id, body);
  if (!task) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }
  return NextResponse.json(task);
}

export async function DELETE(request: NextRequest) {
  await ensureDbReady();
  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }
  const service = new TaskService(getDb());
  await service.delete(id);
  return NextResponse.json({ ok: true });
}
