import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { MeetingService } from "@/lib/domain/meeting-service";
import { requireProject } from "@/lib/data/server";
import { CreateMeetingForm } from "./create-meeting-form";

export default async function MeetingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: projectId } = await params;
  await requireProject(projectId);
  await ensureDbReady();
  const meetings = await new MeetingService(getDb()).listByProject(projectId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold">会议</h2>
          <p className="text-sm text-muted-foreground">
            上传 PDF 纪要并由 AI 拆解为提案
          </p>
        </div>
        <CreateMeetingForm projectId={projectId} />
      </div>
      {meetings.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          暂无会议，点击「新建会议」开始。
        </p>
      ) : (
        <>
        {/* Mobile card view */}
        <div className="space-y-3 sm:hidden">
          {meetings.map((m) => (
            <div key={m.id} className="rounded-md border p-4 space-y-1">
              <p className="font-medium">{m.title}</p>
              <p className="text-sm text-muted-foreground">{m.heldAt ?? "日期未设置"}</p>
              <Link
                href={`/projects/${projectId}/meetings/${m.id}`}
                className="text-sm text-primary hover:underline"
              >
                查看详情 →
              </Link>
            </div>
          ))}
        </div>
        {/* Desktop table */}
        <div className="hidden sm:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>标题</TableHead>
                <TableHead>日期</TableHead>
                <TableHead>PDF</TableHead>
                <TableHead>抽取</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {meetings.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="font-medium">{m.title}</TableCell>
                  <TableCell>{m.heldAt ?? "—"}</TableCell>
                  <TableCell>
                    {m.pdfAssetId ? (
                      <Badge>已上传</Badge>
                    ) : (
                      <Badge variant="outline">未上传</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{m.extractionStatus}</Badge>
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/projects/${projectId}/meetings/${m.id}`}
                      className={cn(buttonVariants({ variant: "link", size: "sm" }))}
                    >
                      详情
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        </>
      )}
    </div>
  );
}
