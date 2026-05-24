import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { ProposalService } from "@/lib/domain/proposal-service";
import { ProjectService } from "@/lib/domain/project-service";
import {
  proposalBatchSchema,
  proposalItemTitle,
} from "@/lib/ai/schemas/proposal-items";

export async function GET() {
  await ensureDbReady();
  const db = getDb();
  const proposalService = new ProposalService(db);
  const proposals = await proposalService.listPending();
  const projects = await new ProjectService(db).list();
  const projectMap = new Map(projects.map((p) => [p.id, p]));

  const enriched = proposals.map((row) => {
    const items = proposalService.parseItems(row);
    const applied = proposalService.getAppliedIndexes(row);
    const project = projectMap.get(row.projectId);
    return {
      ...row,
      projectName: project?.name ?? row.projectId,
      items: items.map((item, index) => ({
        index,
        type: item.type,
        title: proposalItemTitle(item),
        confidence: item.confidence,
        applied: applied.includes(index),
      })),
    };
  });

  return NextResponse.json(enriched);
}

export async function POST(request: NextRequest) {
  await ensureDbReady();
  const body = (await request.json()) as {
    projectId?: string;
    sourceLabel?: string;
    meetingId?: string;
    items?: unknown;
  };

  if (!body.projectId || !body.items) {
    return NextResponse.json(
      { error: "projectId and items are required" },
      { status: 400 },
    );
  }

  const parsed = proposalBatchSchema.safeParse({ items: body.items });
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const row = await new ProposalService(getDb()).createBatch({
    projectId: body.projectId,
    items: parsed.data.items,
    sourceLabel: body.sourceLabel,
    meetingId: body.meetingId,
  });

  return NextResponse.json(row, { status: 201 });
}
