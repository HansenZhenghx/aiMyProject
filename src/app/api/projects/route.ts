import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { ProjectService } from "@/lib/domain/project-service";
import { createProjectWithExtras } from "@/lib/domain/create-project";

const GROUP_LABELS = ["工作", "个人", "副业"] as const;

export async function GET() {
  await ensureDbReady();
  const projects = await new ProjectService(getDb()).list();
  return NextResponse.json(projects);
}

export async function POST(request: NextRequest) {
  await ensureDbReady();
  const body = (await request.json()) as {
    name?: string;
    description?: string;
    groupLabel?: string;
    color?: string;
    obsidianFolder?: string;
    goals?: {
      title: string;
      successCriteria?: string;
      progress?: number;
    }[];
    starterTasks?: {
      title: string;
      status?: string;
      priority?: string;
      dueDate?: string;
      assignee?: string;
    }[];
  };

  if (!body.name?.trim()) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  if (
    body.groupLabel &&
    !GROUP_LABELS.includes(body.groupLabel as (typeof GROUP_LABELS)[number])
  ) {
    return NextResponse.json({ error: "invalid groupLabel" }, { status: 400 });
  }

  try {
    const result = await createProjectWithExtras(getDb(), {
      name: body.name,
      description: body.description,
      groupLabel: body.groupLabel,
      color: body.color,
      obsidianFolder: body.obsidianFolder,
      goals: body.goals?.map((g) => ({
        title: g.title,
        successCriteria: g.successCriteria,
        progress: g.progress ?? 0,
      })),
      starterTasks: body.starterTasks?.map((t) => ({
        title: t.title,
        status: (t.status ?? "todo") as "backlog" | "todo" | "in_progress",
        priority: (t.priority ?? "normal") as
          | "low"
          | "normal"
          | "high"
          | "urgent",
        dueDate: t.dueDate,
        assignee: t.assignee,
      })),
    });
    return NextResponse.json(result, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Create failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
