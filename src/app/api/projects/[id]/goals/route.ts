import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { GoalService } from "@/lib/domain/goal-service";
import { ProjectService } from "@/lib/domain/project-service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await ensureDbReady();
  const { id: projectId } = await context.params;
  const goals = await new GoalService(getDb()).listByProject(projectId);
  return NextResponse.json(goals);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await ensureDbReady();
  const { id: projectId } = await context.params;

  const svc = new ProjectService(getDb());
  const project = await svc.getById(projectId);
  if (!project) {
    return NextResponse.json({ error: "project not found" }, { status: 404 });
  }

  const body = (await request.json()) as { title?: string; successCriteria?: string };
  if (!body.title?.trim()) {
    return NextResponse.json({ error: "title is required" }, { status: 400 });
  }

  const goal = await new GoalService(getDb()).create({
    projectId,
    title: body.title.trim(),
    successCriteria: body.successCriteria?.trim() || undefined,
  });
  return NextResponse.json(goal, { status: 201 });
}
