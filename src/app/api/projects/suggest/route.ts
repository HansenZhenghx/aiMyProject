import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { suggestProjectDraft } from "@/lib/ai/suggest-project";

export async function POST(request: NextRequest) {
  await ensureDbReady();
  const body = (await request.json()) as { brief?: string };

  if (!body.brief?.trim()) {
    return NextResponse.json({ error: "brief is required" }, { status: 400 });
  }

  try {
    const draft = await suggestProjectDraft(getDb(), body.brief.trim());
    return NextResponse.json({ draft });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Suggest failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
