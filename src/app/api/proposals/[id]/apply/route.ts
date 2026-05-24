import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { applyProposalItems } from "@/lib/domain/apply-proposal";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await ensureDbReady();
  const { id } = await context.params;
  const body = (await request.json()) as { indexes?: number[] };

  if (!body.indexes?.length) {
    return NextResponse.json(
      { error: "indexes array is required" },
      { status: 400 },
    );
  }

  try {
    const result = await applyProposalItems(getDb(), id, body.indexes);
    return NextResponse.json(result);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Apply failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
