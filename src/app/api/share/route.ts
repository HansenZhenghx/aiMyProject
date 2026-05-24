import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { ShareService } from "@/lib/share/share-service";
import type { ShareChannel, ShareTemplateId } from "@/lib/share/types";

const TEMPLATE_IDS: ShareTemplateId[] = [
  "weekly_digest",
  "meeting_summary",
  "task_list",
  "changes_applied",
];

function parseBuildInput(searchParams: URLSearchParams) {
  const templateId = searchParams.get("templateId") as ShareTemplateId | null;
  const projectId = searchParams.get("projectId");
  if (!templateId || !projectId) {
    return { error: "templateId and projectId are required" as const };
  }
  if (!TEMPLATE_IDS.includes(templateId)) {
    return { error: "invalid templateId" as const };
  }
  const meetingId = searchParams.get("meetingId") ?? undefined;
  const proposalId = searchParams.get("proposalId") ?? undefined;
  const taskIdsParam = searchParams.get("taskIds");
  const taskIds = taskIdsParam
    ? taskIdsParam.split(",").filter(Boolean)
    : undefined;
  return { templateId, projectId, meetingId, proposalId, taskIds };
}

export async function GET(request: NextRequest) {
  await ensureDbReady();
  const parsed = parseBuildInput(request.nextUrl.searchParams);
  if ("error" in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const result = await new ShareService(getDb()).build(parsed);
    return NextResponse.json(result);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Build failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: NextRequest) {
  await ensureDbReady();
  const body = (await request.json()) as {
    templateId?: ShareTemplateId;
    projectId?: string;
    channel?: ShareChannel;
    meetingId?: string;
    proposalId?: string;
    taskIds?: string[];
  };

  if (!body.templateId || !body.projectId || !body.channel) {
    return NextResponse.json(
      { error: "templateId, projectId, and channel are required" },
      { status: 400 },
    );
  }
  if (!TEMPLATE_IDS.includes(body.templateId)) {
    return NextResponse.json({ error: "invalid templateId" }, { status: 400 });
  }
  if (body.channel !== "feishu" && body.channel !== "wechat_manual") {
    return NextResponse.json({ error: "invalid channel" }, { status: 400 });
  }

  try {
    const result = await new ShareService(getDb()).share({
      templateId: body.templateId,
      projectId: body.projectId,
      channel: body.channel,
      meetingId: body.meetingId,
      proposalId: body.proposalId,
      taskIds: body.taskIds,
    });
    return NextResponse.json(result);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Share failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
