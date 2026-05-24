import { NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { extractMeeting } from "@/lib/ai/orchestrator";
import { ActivityLogService } from "@/lib/domain/activity-log-service";
import { MeetingService } from "@/lib/domain/meeting-service";
import { ProposalService } from "@/lib/domain/proposal-service";
import { proposalItemTitle } from "@/lib/ai/schemas/proposal-items";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await ensureDbReady();
  const { id: meetingId } = await context.params;
  const db = getDb();
  const meetingService = new MeetingService(db);
  const meeting = await meetingService.getById(meetingId);

  if (!meeting) {
    return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
  }

  try {
    let text = await meetingService.getExtractedText(meetingId);
    if (!text?.trim()) {
      return NextResponse.json(
        { error: "请先上传 PDF 或填写会议笔记" },
        { status: 400 },
      );
    }

    const extraction = await extractMeeting(db, meeting.projectId, text);
    const batch = await new ProposalService(db).createBatch({
      projectId: meeting.projectId,
      meetingId,
      sourceLabel: meeting.title,
      items: extraction.items,
    });

    await meetingService.linkProposal(meetingId, batch.id);
    await new ActivityLogService(db).log({
      projectId: meeting.projectId,
      entityType: "meeting",
      entityId: meetingId,
      action: "meeting_extracted",
      payload: { proposalId: batch.id, itemCount: extraction.items.length },
    });

    return NextResponse.json({
      proposalId: batch.id,
      items: extraction.items.map((entry, index) => ({
        index,
        type: entry.item.type,
        title: proposalItemTitle(entry.item),
        confidence: entry.item.confidence,
        excerpt: entry.sourceSpans?.[0]?.excerpt,
      })),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Extraction failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
