import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { GoalService } from "@/lib/domain/goal-service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await ensureDbReady();
  const { id } = await context.params;
  const body = (await request.json()) as {
    title?: string;
    successCriteria?: string;
    progress?: number;
  };

  const patch: { title?: string; successCriteria?: string; progress?: number } = {};
  if (body.title !== undefined) patch.title = body.title.trim();
  if (body.successCriteria !== undefined) patch.successCriteria = body.successCriteria.trim();
  if (body.progress !== undefined) {
    const p = Number(body.progress);
    if (isNaN(p) || p < 0 || p > 100) {
      return NextResponse.json({ error: "progress must be 0–100" }, { status: 400 });
    }
    patch.progress = p;
  }

  const updated = await new GoalService(getDb()).update(id, patch);
  if (!updated) {
    return NextResponse.json({ error: "goal not found" }, { status: 404 });
  }
  return NextResponse.json(updated);
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await ensureDbReady();
  const { id } = await context.params;
  await new GoalService(getDb()).delete(id);
  return NextResponse.json({ ok: true });
}
