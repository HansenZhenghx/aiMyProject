import { notFound } from "next/navigation";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { MeetingService } from "@/lib/domain/meeting-service";
import { MeetingDetailClient } from "./meeting-detail-client";

export default async function MeetingDetailPage({
  params,
}: {
  params: Promise<{ id: string; mid: string }>;
}) {
  const { id: projectId, mid } = await params;
  await ensureDbReady();
  const meeting = await new MeetingService(getDb()).getById(mid);

  if (!meeting || meeting.projectId !== projectId) notFound();

  return (
    <MeetingDetailClient
      meetingId={meeting.id}
      projectId={meeting.projectId}
      meetingTitle={meeting.title}
      heldAt={meeting.heldAt}
      extractionStatus={meeting.extractionStatus}
      hasPdf={Boolean(meeting.pdfAssetId)}
      linkedProposalId={meeting.linkedProposalBatchId}
    />
  );
}
