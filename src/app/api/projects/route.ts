import { NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { ProjectService } from "@/lib/domain/project-service";

export async function GET() {
  await ensureDbReady();
  const service = new ProjectService(getDb());
  const projects = await service.list();
  return NextResponse.json(projects);
}
