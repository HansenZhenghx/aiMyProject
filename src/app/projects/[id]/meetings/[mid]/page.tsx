import { notFound } from "next/navigation";
import { mockMeetings } from "@/lib/mock-data";
import { MeetingDetailClient } from "./meeting-detail-client";

export default async function MeetingDetailPage({
  params,
}: {
  params: Promise<{ id: string; mid: string }>;
}) {
  const { mid } = await params;
  const meeting = mockMeetings.find((m) => m.id === mid);
  if (!meeting) notFound();

  return <MeetingDetailClient meetingTitle={meeting.title} />;
}
