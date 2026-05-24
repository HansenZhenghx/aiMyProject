import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { runProjectChat } from "@/lib/ai/orchestrator";

export async function POST(request: NextRequest) {
  await ensureDbReady();
  const body = (await request.json()) as {
    projectId?: string;
    message?: string;
  };

  if (!body.projectId || !body.message?.trim()) {
    return NextResponse.json(
      { error: "projectId and message are required" },
      { status: 400 },
    );
  }

  try {
    const result = await runProjectChat(
      getDb(),
      body.projectId,
      body.message.trim(),
    );
    return NextResponse.json(result);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Chat failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
