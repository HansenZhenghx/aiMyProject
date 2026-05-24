import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { ProposalService } from "@/lib/domain/proposal-service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await ensureDbReady();
  const { id } = await context.params;
  const svc = new ProposalService(getDb());
  const row = await svc.getById(id);
  if (!row) {
    return NextResponse.json({ error: "proposal not found" }, { status: 404 });
  }
  await svc.ignore(id);
  return NextResponse.json({ ok: true });
}
